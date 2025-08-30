import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { toast } from 'sonner';
import VideoCallButton from '../VideoCallButton';
import { useAppStore } from '@/store';
import { useSocket } from '@/context/SocketContext';

// Mock dependencies
vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
    loading: vi.fn(),
    dismiss: vi.fn()
  }
}));

vi.mock('@/context/SocketContext', () => ({
  useSocket: vi.fn()
}));

vi.mock('@/store', () => ({
  useAppStore: vi.fn()
}));

// Mock navigator.mediaDevices
const mockGetUserMedia = vi.fn();
Object.defineProperty(global.navigator, 'mediaDevices', {
  value: {
    getUserMedia: mockGetUserMedia
  },
  writable: true
});

// Mock RTCPeerConnection
global.RTCPeerConnection = vi.fn();

describe('Video Call Error Handling Integration', () => {
  const mockSocket = {
    emit: vi.fn()
  };

  const mockStore = {
    selectedChatData: { id: 'recipient-123', name: 'Test User' },
    selectedChatType: 'contact',
    userInfo: { id: 'user-123', firstName: 'Test', lastName: 'User' },
    isInCall: false,
    callStatus: 'idle',
    setCallStatus: vi.fn(),
    setCurrentCall: vi.fn(),
    setLocalStream: vi.fn()
  };

  beforeEach(() => {
    vi.clearAllMocks();
    useSocket.mockReturnValue(mockSocket);
    useAppStore.mockReturnValue(mockStore);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Media Access Errors', () => {
    it('should handle NotAllowedError with user-friendly message', async () => {
      mockGetUserMedia.mockRejectedValue(new DOMException('Permission denied', 'NotAllowedError'));

      render(<VideoCallButton recipientId="recipient-123" />);
      
      const callButton = screen.getByRole('button');
      fireEvent.click(callButton);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith(
          expect.stringContaining('Camera and microphone access is required'),
          { duration: 6000 }
        );
      });
    });

    it('should handle NotFoundError with user-friendly message', async () => {
      mockGetUserMedia.mockRejectedValue(new DOMException('Device not found', 'NotFoundError'));

      render(<VideoCallButton recipientId="recipient-123" />);
      
      const callButton = screen.getByRole('button');
      fireEvent.click(callButton);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith(
          expect.stringContaining('No camera or microphone found'),
          { duration: 5000 }
        );
      });
    });

    it('should handle NotReadableError with user-friendly message', async () => {
      mockGetUserMedia.mockRejectedValue(new DOMException('Device in use', 'NotReadableError'));

      render(<VideoCallButton recipientId="recipient-123" />);
      
      const callButton = screen.getByRole('button');
      fireEvent.click(callButton);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith(
          expect.stringContaining('already in use by another application'),
          { duration: 5000 }
        );
      });
    });

    it('should handle OverconstrainedError with user-friendly message', async () => {
      mockGetUserMedia.mockRejectedValue(new DOMException('Constraints not supported', 'OverconstrainedError'));

      render(<VideoCallButton recipientId="recipient-123" />);
      
      const callButton = screen.getByRole('button');
      fireEvent.click(callButton);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith(
          expect.stringContaining("doesn't support the required settings"),
          { duration: 4000 }
        );
      });
    });

    it('should handle SecurityError with user-friendly message', async () => {
      mockGetUserMedia.mockRejectedValue(new DOMException('Security error', 'SecurityError'));

      render(<VideoCallButton recipientId="recipient-123" />);
      
      const callButton = screen.getByRole('button');
      fireEvent.click(callButton);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith(
          expect.stringContaining('security restrictions'),
          { duration: 5000 }
        );
      });
    });

    it('should handle unknown errors with generic message', async () => {
      mockGetUserMedia.mockRejectedValue(new Error('Unknown error'));

      render(<VideoCallButton recipientId="recipient-123" />);
      
      const callButton = screen.getByRole('button');
      fireEvent.click(callButton);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith(
          expect.stringContaining('Failed to access camera and microphone'),
          { duration: 4000 }
        );
      });
    });
  });

  describe('Connection Validation', () => {
    it('should show error when socket is not available', async () => {
      useSocket.mockReturnValue(null);

      render(<VideoCallButton recipientId="recipient-123" />);
      
      const callButton = screen.getByRole('button');
      fireEvent.click(callButton);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith('Connection error. Please try again.');
      });
    });

    it('should show error when recipient data is missing', async () => {
      useAppStore.mockReturnValue({
        ...mockStore,
        selectedChatData: null
      });

      render(<VideoCallButton recipientId="recipient-123" />);
      
      const callButton = screen.getByRole('button');
      fireEvent.click(callButton);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith('Unable to initiate call. Please try again.');
      });
    });

    it('should show error when user is already in a call', async () => {
      useAppStore.mockReturnValue({
        ...mockStore,
        isInCall: true,
        callStatus: 'active'
      });

      render(<VideoCallButton recipientId="recipient-123" />);
      
      const callButton = screen.getByRole('button');
      fireEvent.click(callButton);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith('You are already in a call.');
      });
    });

    it('should show error for group chat attempts', async () => {
      useAppStore.mockReturnValue({
        ...mockStore,
        selectedChatType: 'channel'
      });

      render(<VideoCallButton recipientId="recipient-123" />);
      
      const callButton = screen.getByRole('button');
      fireEvent.click(callButton);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith('Video calls are only available in direct messages.');
      });
    });
  });

  describe('Browser Compatibility', () => {
    it('should show error when getUserMedia is not supported', async () => {
      const originalNavigator = global.navigator;
      global.navigator = { mediaDevices: null };

      render(<VideoCallButton recipientId="recipient-123" />);
      
      const callButton = screen.getByRole('button');
      fireEvent.click(callButton);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith(
          expect.stringContaining("browser doesn't support video calls"),
          { duration: 6000 }
        );
      });

      global.navigator = originalNavigator;
    });

    it('should show error when RTCPeerConnection is not supported', async () => {
      const originalRTC = global.RTCPeerConnection;
      global.RTCPeerConnection = undefined;

      render(<VideoCallButton recipientId="recipient-123" />);
      
      const callButton = screen.getByRole('button');
      fireEvent.click(callButton);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith(
          expect.stringContaining("browser doesn't support video calls"),
          { duration: 6000 }
        );
      });

      global.RTCPeerConnection = originalRTC;
    });
  });

  describe('Successful Call Initiation', () => {
    it('should show loading and success messages for successful call', async () => {
      const mockStream = { getTracks: () => [] };
      mockGetUserMedia.mockResolvedValue(mockStream);

      render(<VideoCallButton recipientId="recipient-123" />);
      
      const callButton = screen.getByRole('button');
      fireEvent.click(callButton);

      // Should show loading message
      await waitFor(() => {
        expect(toast.loading).toHaveBeenCalledWith(
          'Accessing camera and microphone...',
          { id: 'media-access' }
        );
      });

      // Should dismiss loading and show success
      await waitFor(() => {
        expect(toast.dismiss).toHaveBeenCalledWith('media-access');
        expect(toast.success).toHaveBeenCalledWith('Calling...', { duration: 2000 });
      });

      // Should emit socket event
      expect(mockSocket.emit).toHaveBeenCalledWith(
        'initiate-video-call',
        expect.objectContaining({
          recipientId: 'recipient-123',
          callerInfo: expect.objectContaining({
            id: 'user-123'
          })
        })
      );
    });
  });
});