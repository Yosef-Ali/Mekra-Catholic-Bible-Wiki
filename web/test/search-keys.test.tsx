import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react';
import { SearchPalette } from '../components/desktop/SearchPalette';

vi.mock('../services/apiClient', () => ({
  wikiApi: { list: () => Promise.resolve([]), search: () => Promise.resolve([]) },
}));

describe('the keys in the search box', () => {
  const openBibleRef = vi.fn();
  const onClose = vi.fn();
  const selected = () => screen.getAllByRole('option').findIndex((o) => o.getAttribute('aria-selected') === 'true');
  const box = () => screen.getByRole('combobox');

  beforeEach(() => {
    vi.clearAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
    render(<SearchPalette open onClose={onClose} setView={vi.fn()} openBibleRef={openBibleRef} />);
    fireEvent.change(box(), { target: { value: 'Samuel' } });
  });
  afterEach(cleanup);

  it('Enter opens the first result', () => {
    fireEvent.keyDown(box(), { key: 'Enter' });
    expect(openBibleRef).toHaveBeenCalledWith({ book: '1 Samuel', chapter: 1 });
    expect(onClose).toHaveBeenCalled();
  });

  it('the arrows move the choice, around the ends too, and Enter opens it', () => {
    expect(selected()).toBe(0);
    fireEvent.keyDown(box(), { key: 'ArrowDown' });
    expect(selected()).toBe(1);
    fireEvent.keyDown(box(), { key: 'ArrowDown' });
    expect(selected()).toBe(0);
    fireEvent.keyDown(box(), { key: 'ArrowUp' });
    expect(selected()).toBe(1);
    fireEvent.keyDown(box(), { key: 'Enter' });
    expect(openBibleRef).toHaveBeenCalledWith({ book: '2 Samuel', chapter: 1 });
  });

  it('new words start again at the first result', () => {
    fireEvent.keyDown(box(), { key: 'ArrowDown' });
    fireEvent.change(box(), { target: { value: 'Kings' } });
    expect(selected()).toBe(0);
  });

  it('does nothing while an Amharic keyboard is finishing a letter, or with no results', () => {
    const enter = createEvent.keyDown(box(), { key: 'Enter', isComposing: true });
    fireEvent(box(), enter);
    fireEvent.change(box(), { target: { value: 'zzzz' } });
    fireEvent.keyDown(box(), { key: 'Enter' });
    fireEvent.keyDown(box(), { key: 'ArrowDown' });
    expect(openBibleRef).not.toHaveBeenCalled();
  });
});
