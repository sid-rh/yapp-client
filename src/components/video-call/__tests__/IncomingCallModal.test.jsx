import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import IncomingCallModal from '../IncomingCallModal';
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
    handleCallTimeout: vi.fn(),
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

describe('IncomingCallModal', () => {
  const mockSocket = {
    emit: vi.fn()
  };

  const mockIncomingCall = {
    callId: 'incoming-call-123',
    callerInfo: {
      id: 'caller-123',
      name: 'John Doe',
      image: 'https://example.com/avatar.jpg'
    }
  };

  const defaultStoreState = {
    incomingCall: mockIncomingCall,
    setIncomingCall: vi.fn(),
    setCallStatus: vi.fn(),
    setLocalStream: vi.fn()
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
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
    vi.useRealTimers();
  });

  it('renders nothing when no incoming call', () => {
    useAppStore.mockReturnValue({
      ...defaultStoreState,
      incomingCall: null
    });

    const { container } = render(<IncomingCallModal />);
    expect(container.firstChild).toBeNull();
  });

  it('renders incoming call modal with caller information', () => {
    render(<IncomingCallModal />);
    
    expect(screen.getByText('Incoming Video Call')).toBeInTheDocument();
    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('wants to start a video call')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /accept/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /decline/i })).toBeInTheDocument();
  });

  it('displays caller avatar with fallback initials', () => {
    render(<IncomingCallModal />);
    
    const avatar = screen.getByRole('img');
    expect(avatar).toHaveAttribute('src', mockIncomingCall.callerInfo.image);
    expect(avatar).toHaveAttribute('alt', mockIncomingCall.callerInfo.name);
  });

  it('displays fallback initials when no caller image', () => {
    useAppStore.mockReturnValue({
      ...defaultStoreState,
      incomingCall: {
        ...mockIncomingCall,
        callerInfo: {
          ...mockIncomingCall.callerInfo,
          image: null
        }
      }
    });

    render(<IncomingCallModal />);
    
    expect(screen.getByText('JD')).toBeInTheDocument();
  });

  it('displays countdown timer', () => {
    render(<IncomingCallModal />);
    
    expect(screen.getByText('Auto-decline in 30s')).toBeInTheDocument();
  });

  it('updates countdown timer every second', () => {
    render(<IncomingCallModal />);
    
    expect(screen.getByText('Auto-decline in 30s')).toBeInTheDocument();
    
    vi.advanceTimersByTime(1000);
    expect(screen.getByText('Auto-decline in 29s')).toBeInTheDocument();
    
    vi.advanceTimersByTime(1000);
    expect(screen.getByText('Auto-decline in 28s')).toBeInTheDocument();
  });

  it('auto-declines call when timer reaches zero', async () => {
    render(<IncomingCallModal />);
    
    // Fast forward to timer expiration
    vi.advanceTimersByTime(30000);
    
    await waitFor(() => {
      expect(mockSocket.emit).toHaveBeenCalledWith('decline-video-call', {
        callId: mockIncomingCall.callId,
        callerId: mockIncomingCall.callerInfo.id
      });
    });
    
    expect(defaultStoreState.setIncomingCall).toHaveBeenCalledWith(null);
    expect(defaultStoreState.setCallStatus).toHaveBeenCalledWith('idle');
  });

  it('declines call when decline button is clicked', async () => {
    render(<IncomingCallModal />);
    
    const declineButton = screen.getByRole('button', { name: /decline/i });
    fireEvent.click(declineButton);
    
    await waitFor(() => {
      expect(mockSocket.emit).toHaveBeenCalledWith('decline-video-call', {
        callId: mockIncomingCall.callId,
        callerId: mockIncomingCall.callerInfo.id
      });
    });
    
    expect(defaultStoreState.setIncomingCall).toHaveBeenCalledWith(null);
    expect(defaultStoreState.setCallStatus).toHaveBeenCalledWith('idle');
    expect(toast.info).toHaveBeenCalledWith('Call declined', { duration: 2000 });
  });

  it('accepts call when accept button is clicked', async () => {
    render(<IncomingCallModal />);
    
    const acceptButton = screen.getByRole('button', { name: /accept/i });
    fireEvent.click(acceptButton);

    await waitFor(() => {
      expect(mockGetUserMedia).toHaveBeenCalledWith({
        video: true,
        audio: true
      });
    });

    expect(mockSocket.emit).toHaveBeenCalledWith('accept-video-call', {
      callId: mockIncomingCall.callId,
      callerId: mockIncomingCall.callerInfo.id
    });
    
    expect(defaultStoreState.setCallStatus).toHaveBeenCalledWith('active');
    expect(defaultStoreState.setIncomingCall).toHaveBeenCalledWith(null);
    expect(toast.success).toHaveBeenCalledWith('Call accepted!', { duration: 2000 });
  });

  it('shows loading toast during media access on accept', async () => {
    let resolveGetUserMedia;
    mockGetUserMedia.mockReturnValue(
      new Promise(resolve => {
        resolveGetUserMedia = resolve;
      })
    );

    render(<IncomingCallModal />);
    
    const acceptButton = screen.getByRole('button', { name: /accept/i });
    fireEvent.click(acceptButton);

    expect(toast.loading).toHaveBeenCalledWith(
      'Accessing camera and microphone...',
      { id: 'accept-media-access' }
    );

    // Resolve the promise
    resolveGetUserMedia({
      getTracks: () => [
        { kind: 'video', stop: vi.fn() },
        { kind: 'audio', stop: vi.fn() }
      ]
    });

    await waitFor(() => {
      expect(toast.dismiss).toHaveBeenCalledWith('accept-media-access');
    });
  });

  it('handles media access errors on accept', async () => {
    const mediaError = new Error('Permission denied');
    mediaError.name = 'NotAllowedError';
    mockGetUserMedia.mockRejectedValue(mediaError);

    render(<IncomingCallModal />);
    
    const acceptButton = screen.getByRole('button', { name: /accept/i });
    fireEvent.click(acceptButton);

    await waitFor(() => {
      expect(toast.dismiss).toHaveBeenCalledWith('accept-media-access');
    });

    // Should decline the call after media error
    expect(mockSocket.emit).toHaveBeenCalledWith('decline-video-call', {
      callId: mockIncomingCall.callId,
      callerId: mockIncomingCall.callerInfo.id
    });
  });

  it('stores local stream after successful media access', async () => {
    const mockStream = {
      getTracks: () => [
        { kind: 'video', stop: vi.fn() },
        { kind: 'audio', stop: vi.fn() }
      ]
    };
    mockGetUserMedia.mockResolvedValue(mockStream);

    render(<IncomingCallModal />);
    
    const acceptButton = screen.getByRole('button', { name: /accept/i });
    fireEvent.click(acceptButton);

    await waitFor(() => {
      expect(defaultStoreState.setLocalStream).toHaveBeenCalledWith(mockStream);
    });
  });

  it('handles missing socket gracefully on decline', () => {
    useSocket.mockReturnValue(null);

    render(<IncomingCallModal />);
    
    const declineButton = screen.getByRole('button', { name: /decline/i });
    
    expect(() => fireEvent.click(declineButton)).not.toThrow();
  });

  it('handles missing socket gracefully on accept', async () => {
    useSocket.mockReturnValue(null);

    render(<IncomingCallModal />);
    
    const acceptButton = screen.getByRole('button', { name: /accept/i });
    
    expect(() => fireEvent.click(acceptButton)).not.toThrow();
  });

  it('resets timer when incoming call changes', () => {
    const { rerender } = render(<IncomingCallModal />);
    
    // Advance timer
    vi.advanceTimersByTime(5000);
    expect(screen.getByText('Auto-decline in 25s')).toBeInTheDocument();
    
    // Change incoming call
    useAppStore.mockReturnValue({
      ...defaultStoreState,
      incomingCall: {
        ...mockIncomingCall,
        callId: 'new-call-id'
      }
    });
    
    rerender(<IncomingCallModal />);
    
    // Timer should reset
    expect(screen.getByText('Auto-decline in 30s')).toBeInTheDocument();
  });

  it('clears timer when incoming call is removed', () => {
    const { rerender } = render(<IncomingCallModal />);
    
    // Remove incoming call
    useAppStore.mockReturnValue({
      ...defaultStoreState,
      incomingCall: null
    });
    
    rerender(<IncomingCallModal />);
    
    // Should not crash and timer should be cleared
    expect(screen.queryByText(/Auto-decline/)).not.toBeInTheDocument();
  });

  it('handles unknown caller name gracefully', () => {
    useAppStore.mockReturnValue({
      ...defaultStoreState,
      incomingCall: {
        ...mockIncomingCall,
        callerInfo: {
          ...mockIncomingCall.callerInfo,
          name: null
        }
      }
    });

    render(<IncomingCallModal />);
    
    expect(screen.getByText('Unknown User')).toBeInTheDocument();
    expect(screen.getByText('U')).toBeInTheDocument(); // Fallback initial
  });

  it('prevents modal from closing via onOpenChange', () => {
    render(<IncomingCallModal />);
    
    const modal = screen.getByRole('dialog');
    expect(modal).toBeInTheDocument();
    
    // The modal should not be closeable via escape or backdrop click
    // This is tested by ensuring onOpenChange is set to empty function
    fireEvent.keyDown(modal, { key: 'Escape' });
    expect(modal).toBeInTheDocument();
  });
});