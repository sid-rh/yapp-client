import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import CallMessage from '../CallMessage';

describe('CallMessage', () => {
  const mockMessage = {
    callData: {
      callId: 'test-call-123',
      callType: 'completed',
      duration: 125 // 2 minutes 5 seconds
    }
  };

  it('renders completed call message correctly', () => {
    render(<CallMessage message={mockMessage} isOwnMessage={true} />);
    
    expect(screen.getByText('Call completed')).toBeInTheDocument();
    expect(screen.getByText('Duration: 2:05')).toBeInTheDocument();
  });

  it('renders missed call message correctly', () => {
    const missedCallMessage = {
      callData: {
        callId: 'test-call-123',
        callType: 'missed',
        duration: 0
      }
    };

    render(<CallMessage message={missedCallMessage} isOwnMessage={false} />);
    
    expect(screen.getByText('Missed call')).toBeInTheDocument();
    expect(screen.queryByText('Duration:')).not.toBeInTheDocument();
  });

  it('renders declined call message correctly', () => {
    const declinedCallMessage = {
      callData: {
        callId: 'test-call-123',
        callType: 'declined',
        duration: 0
      }
    };

    render(<CallMessage message={declinedCallMessage} isOwnMessage={true} />);
    
    expect(screen.getByText('Call declined')).toBeInTheDocument();
  });

  it('renders initiated call message correctly for own message', () => {
    const initiatedCallMessage = {
      callData: {
        callId: 'test-call-123',
        callType: 'initiated',
        duration: 0
      }
    };

    render(<CallMessage message={initiatedCallMessage} isOwnMessage={true} />);
    
    expect(screen.getByText('Outgoing call')).toBeInTheDocument();
  });

  it('renders initiated call message correctly for incoming message', () => {
    const initiatedCallMessage = {
      callData: {
        callId: 'test-call-123',
        callType: 'initiated',
        duration: 0
      }
    };

    render(<CallMessage message={initiatedCallMessage} isOwnMessage={false} />);
    
    expect(screen.getByText('Incoming call')).toBeInTheDocument();
  });

  it('formats duration correctly for hours', () => {
    const longCallMessage = {
      callData: {
        callId: 'test-call-123',
        callType: 'completed',
        duration: 3665 // 1 hour 1 minute 5 seconds
      }
    };

    render(<CallMessage message={longCallMessage} isOwnMessage={true} />);
    
    expect(screen.getByText('Duration: 1:01:05')).toBeInTheDocument();
  });
});