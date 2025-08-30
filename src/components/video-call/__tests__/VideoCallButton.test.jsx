import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import VideoCallButton from '../VideoCallButton';
import { useAppStore } from '@/store';
import { useSocket } from '@/context/SocketContext';
import { toast } from 'sonner';

// Mock dependencies
vi.mock('@/store');
vi.mock('@/context/SocketContext');
vi.mock('sonner');
vi.mock('@/utils/video-call-error-handler', () => ({
  createVideoCallErrorHandler: vi.fn(() => ({
    checkBrowserCompatibility: vi.fn(() => true),
    handleMediaError: vi.fn(),
    cleanup: vi.fn()
  }))
}));

// Mock getUserMedia
const mockGetUserMedia = vi.fn();
Object.defineProperty(navigator, 'mediaDevices', {
  writable: true,
  value: {
    getUserMedia: mockGetUserMedia
  }
});

describe('VideoCallButton', () => {
  const mockSocket = {
    emit: vi.fn()
  };

  const defaultStoreState = {
    selectedChatData: {
      id: 'user-123',
      firstName: 'Test',
      lastName: 'User',
      email: 'test@example.com'
    },
    selectedChatType: 'contact',
    userInfo: {
      id: 'current-user',
      firstName: 'Current',
      lastName: 'User',
      email: 'current@example.com'
    },
    isInCall: false,
    callStatus: 'idle',
    setCallStatus: vi.fn(),
    setCurrentCall: vi.fn(),
    setLocalStream: vi.fn()
  };

  beforeEach(() => {
    vi.clearAllMocks();
    useSocket.mockReturnValue(mockSocket);
    useAppStore.mockReturnValue(defaultStoreState);
    useAppStore.getState = vi.fn(() => defaultStoreState);
    mockGetUserMedia.mockResolvedValue({
      getTracks: () => [
        { kind: 'video', stop: vi.fn() },
        { kind: 'audio', stop: vi.fn() }
      ]
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('renders video call button', () => {
    render(<VideoCallButton recipientId="user-123" />);
    
    const button = screen.getByRole('button');
    expect(button).toBeInTheDocument();
    expect(button).toHaveAttribute('title', 'Start video call');
  });

  it('is disabled when no socket connection', () => {
    useSocket.mockReturnValue(null);
    
    render(<VideoCallButton recipientId="user-123" />);
    
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('title', 'Video call unavailable');
  });

  it('is disabled when no recipient ID', () => {
    render(<VideoCallButton recipientId="" />);
    
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
  });

  it('is disabled when not in contact chat', () => {
    useAppStore.mockReturnValue({
      ...defaultStoreState,
      selectedChatType: 'channel'
    });
    
    render(<VideoCallButton recipientId="user-123" />);
    
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
  });

  it('is disabled when already in call', () => {
    useAppStore.mockReturnValue({
      ...defaultStoreState,
      isInCall: true
    });
    
    render(<VideoCallButton recipientId="user-123" />);
    
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
  });

  it('is disabled when call status is not idle', () => {
    useAppStore.mockReturnValue({
      ...defaultStoreState,
      callStatus: 'calling'
    });
    
    render(<VideoCallButton recipientId="user-123" />);
    
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
  });

  it('is disabled when disabled prop is true', () => {
    render(<VideoCallButton recipientId="user-123" disabled={true} />);
    
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
  });

  it('initiates video call when clicked', async () => {
    render(<VideoCallButton recipientId="user-123" />);
    
    const button = screen.getByRole('button');
    fireEvent.click(button);

    await waitFor(() => {
      expect(mockGetUserMedia).toHaveBeenCalledWith({
        video: true,
        audio: true
      });
    });

    expect(defaultStoreState.setCallStatus).toHaveBeenCalledWith('calling');
    expect(defaultStoreState.setCurrentCall).toHaveBeenCalledWith(
      expect.objectContaining({
        remoteUserId: 'user-123',
        remoteUserInfo: defaultStoreState.selectedChatData,
        isInitiator: true
      })
    );
    expect(mockSocket.emit).toHaveBeenCalledWith(
      'initiate-video-call',
      expect.objectContaining({
        recipientId: 'user-123',
        callerInfo: defaultStoreState.userInfo
      })
    );
  });

  it('shows loading toast during media access', async () => {
    let resolveGetUserMedia;
    mockGetUserMedia.mockReturnValue(
      new Promise(resolve => {
        resolveGetUserMedia = resolve;
      })
    );

    render(<VideoCallButton recipientId="user-123" />);
    
    const button = screen.getByRole('button');
    fireEvent.click(button);

    expect(toast.loading).toHaveBeenCalledWith(
      'Accessing camera and microphone...',
      { id: 'media-access' }
    );

    // Resolve the promise
    resolveGetUserMedia({
      getTracks: () => [
        { kind: 'video', stop: vi.fn() },
        { kind: 'audio', stop: vi.fn() }
      ]
    });

    await waitFor(() => {
      expect(toast.dismiss).toHaveBeenCalledWith('media-access');
    });
  });

  it('handles media access errors', async () => {
    const mediaError = new Error('Permission denied');
    mediaError.name = 'NotAllowedError';
    mockGetUserMedia.mockRejectedValue(mediaError);

    render(<VideoCallButton recipientId="user-123" />);
    
    const button = screen.getByRole('button');
    fireEvent.click(button);

    await waitFor(() => {
      expect(toast.dismiss).toHaveBeenCalledWith('media-access');
    });
  });

  it('button is disabled when user is already in call', () => {
    useAppStore.mockReturnValue({
      ...defaultStoreState,
      isInCall: true,
      callStatus: 'active'
    });

    render(<VideoCallButton recipientId="user-123" />);
    
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('title', 'Video call unavailable');
  });

  it('button is disabled when not in direct message', () => {
    useAppStore.mockReturnValue({
      ...defaultStoreState,
      selectedChatType: 'channel'
    });

    render(<VideoCallButton recipientId="user-123" />);
    
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('title', 'Video call unavailable');
  });

  it('button is disabled when no socket connection', () => {
    useSocket.mockReturnValue(null);

    render(<VideoCallButton recipientId="user-123" />);
    
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('title', 'Video call unavailable');
  });

  it('button is disabled when no recipient data', () => {
    useAppStore.mockReturnValue({
      ...defaultStoreState,
      selectedChatData: null
    });

    render(<VideoCallButton recipientId="user-123" />);
    
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('title', 'Video call unavailable');
  });

  it('generates unique call ID for each call', async () => {
    render(<VideoCallButton recipientId="user-123" />);
    
    const button = screen.getByRole('button');
    
    // First call
    fireEvent.click(button);
    await waitFor(() => {
      expect(defaultStoreState.setCurrentCall).toHaveBeenCalled();
    });
    
    const firstCallId = defaultStoreState.setCurrentCall.mock.calls[0][0].callId;
    
    // Reset mocks
    vi.clearAllMocks();
    useAppStore.mockReturnValue(defaultStoreState);
    
    // Second call
    fireEvent.click(button);
    await waitFor(() => {
      expect(defaultStoreState.setCurrentCall).toHaveBeenCalled();
    });
    
    const secondCallId = defaultStoreState.setCurrentCall.mock.calls[0][0].callId;
    
    expect(firstCallId).not.toBe(secondCallId);
  });

  it('stores local stream after successful media access', async () => {
    const mockStream = {
      getTracks: () => [
        { kind: 'video', stop: vi.fn() },
        { kind: 'audio', stop: vi.fn() }
      ]
    };
    mockGetUserMedia.mockResolvedValue(mockStream);

    render(<VideoCallButton recipientId="user-123" />);
    
    const button = screen.getByRole('button');
    fireEvent.click(button);

    await waitFor(() => {
      expect(defaultStoreState.setLocalStream).toHaveBeenCalledWith(mockStream);
    });
  });

  it('shows success message after initiating call', async () => {
    render(<VideoCallButton recipientId="user-123" />);
    
    const button = screen.getByRole('button');
    fireEvent.click(button);

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith('Calling...', { duration: 2000 });
    });
  });
});