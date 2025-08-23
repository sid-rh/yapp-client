import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import VideoCallControls from '../VideoCallControls';

describe('VideoCallControls', () => {
  const defaultProps = {
    isAudioMuted: false,
    isVideoMuted: false,
    onToggleAudio: vi.fn(),
    onToggleVideo: vi.fn(),
    onEndCall: vi.fn(),
    disabled: false
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders all control buttons', () => {
    render(<VideoCallControls {...defaultProps} />);
    
    expect(screen.getByLabelText('Mute microphone')).toBeInTheDocument();
    expect(screen.getByLabelText('Turn off camera')).toBeInTheDocument();
    expect(screen.getByLabelText('End call')).toBeInTheDocument();
  });

  it('shows correct icons when audio is muted', () => {
    render(<VideoCallControls {...defaultProps} isAudioMuted={true} />);
    
    expect(screen.getByLabelText('Unmute microphone')).toBeInTheDocument();
  });

  it('shows correct icons when video is muted', () => {
    render(<VideoCallControls {...defaultProps} isVideoMuted={true} />);
    
    expect(screen.getByLabelText('Turn on camera')).toBeInTheDocument();
  });

  it('calls onToggleAudio when audio button is clicked', () => {
    render(<VideoCallControls {...defaultProps} />);
    
    fireEvent.click(screen.getByLabelText('Mute microphone'));
    expect(defaultProps.onToggleAudio).toHaveBeenCalledTimes(1);
  });

  it('calls onToggleVideo when video button is clicked', () => {
    render(<VideoCallControls {...defaultProps} />);
    
    fireEvent.click(screen.getByLabelText('Turn off camera'));
    expect(defaultProps.onToggleVideo).toHaveBeenCalledTimes(1);
  });

  it('shows confirmation dialog when end call button is clicked', async () => {
    render(<VideoCallControls {...defaultProps} />);
    
    fireEvent.click(screen.getByLabelText('End call'));
    
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'End Call' })).toBeInTheDocument();
      expect(screen.getByText('Are you sure you want to end this call? This action cannot be undone.')).toBeInTheDocument();
    });
  });

  it('calls onEndCall when confirmation is accepted', async () => {
    render(<VideoCallControls {...defaultProps} />);
    
    // Click end call button
    fireEvent.click(screen.getByLabelText('End call'));
    
    // Wait for dialog to appear and click confirm
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'End Call' })).toBeInTheDocument();
    });
    
    fireEvent.click(screen.getByRole('button', { name: /^End Call$/ }));
    
    expect(defaultProps.onEndCall).toHaveBeenCalledTimes(1);
  });

  it('does not call onEndCall when confirmation is cancelled', async () => {
    render(<VideoCallControls {...defaultProps} />);
    
    // Click end call button
    fireEvent.click(screen.getByLabelText('End call'));
    
    // Wait for dialog to appear and click cancel
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'End Call' })).toBeInTheDocument();
    });
    
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    
    expect(defaultProps.onEndCall).not.toHaveBeenCalled();
  });

  it('disables media buttons when disabled prop is true but keeps end call enabled', () => {
    render(<VideoCallControls {...defaultProps} disabled={true} />);
    
    expect(screen.getByLabelText('Mute microphone')).toBeDisabled();
    expect(screen.getByLabelText('Turn off camera')).toBeDisabled();
    expect(screen.getByLabelText('End call')).not.toBeDisabled();
  });

  it('disables end call button when disableEndCall prop is true', () => {
    render(<VideoCallControls {...defaultProps} disableEndCall={true} />);
    
    expect(screen.getByLabelText('End call')).toBeDisabled();
  });

  it('applies correct button variants based on mute states', () => {
    const { rerender } = render(<VideoCallControls {...defaultProps} />);
    
    // Check unmuted states (secondary variant)
    expect(screen.getByLabelText('Mute microphone')).toHaveClass('bg-secondary');
    expect(screen.getByLabelText('Turn off camera')).toHaveClass('bg-secondary');
    
    // Check muted states (destructive variant)
    rerender(<VideoCallControls {...defaultProps} isAudioMuted={true} isVideoMuted={true} />);
    expect(screen.getByLabelText('Unmute microphone')).toHaveClass('bg-destructive');
    expect(screen.getByLabelText('Turn on camera')).toHaveClass('bg-destructive');
  });
});