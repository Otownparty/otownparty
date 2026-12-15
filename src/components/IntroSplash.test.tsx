import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import IntroSplash from './IntroSplash';

const state = vi.hoisted(() => ({ data: { url: '/first.jpg', media_type: 'image', image_seconds: 5 }, isPending: false }));
vi.mock('@/hooks/useSiteIntro', () => ({ useSiteIntro: () => state }));
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('intro playback', () => {
  it('keeps the initially loaded picture and times it only after load', () => {
    vi.useFakeTimers();
    state.data = { url: '/first.jpg', media_type: 'image', image_seconds: 5 };
    const done = vi.fn();
    const view = render(<IntroSplash onDone={done} />);
    act(() => vi.advanceTimersByTime(10000));
    expect(done).not.toHaveBeenCalled();
    fireEvent.load(screen.getByAltText('Otown Party intro picture'));
    state.data = { url: '/replacement.jpg', media_type: 'image', image_seconds: 3 };
    view.rerender(<IntroSplash onDone={done} />);
    expect(screen.getByAltText('Otown Party intro picture')).toHaveAttribute('src', '/first.jpg');
    act(() => vi.advanceTimersByTime(4999));
    expect(done).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(601));
    expect(done).toHaveBeenCalledTimes(1);
  });
  it('keeps the current video until its ended event', () => {
    vi.useFakeTimers();
    state.data = { url: '/first.mp4', media_type: 'video', image_seconds: 5 };
    const done = vi.fn();
    const view = render(<IntroSplash onDone={done} />);
    state.data = { url: '/replacement.mp4', media_type: 'video', image_seconds: 5 };
    view.rerender(<IntroSplash onDone={done} />);
    expect(screen.getByLabelText('Otown Party intro video')).toHaveAttribute('src', '/first.mp4');
    act(() => vi.advanceTimersByTime(60000));
    expect(done).not.toHaveBeenCalled();
    fireEvent.ended(screen.getByLabelText('Otown Party intro video'));
    act(() => vi.advanceTimersByTime(600));
    expect(done).toHaveBeenCalledTimes(1);
  });
});