import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EquipmentCatalog } from './EquipmentCatalog';
import { request } from '../../lib/api-client';

vi.mock('../../lib/api-client', () => ({ request: vi.fn() }));
const api = vi.mocked(request);
const item = { id: '1', assetCode: 'CAM-1', modelName: 'Camera', category: 'Media', serviceability: 'SERVICEABLE', available: true };
beforeEach(() => { api.mockReset(); });

describe('F08-03 catalog search UI', () => {
  it('renders the authoritative assetCode/id order without client resorting', async () => {
    api.mockResolvedValue({ items: [
      { ...item, id: 'a', assetCode: 'A-01', modelName: 'First' },
      { ...item, id: 'b', assetCode: 'A-01', modelName: 'Second' },
      { ...item, id: 'c', assetCode: 'B-01', modelName: 'Third' }
    ] });
    render(<EquipmentCatalog canBorrow />);
    await screen.findByRole('heading', { name: 'First' });
    const rows = within(screen.getByRole('region', { name: 'Equipment Catalog' })).getAllByRole('listitem');
    expect(rows.map(row => within(row).getByRole('heading').textContent)).toEqual(['First', 'Second', 'Third']);
  });
  it('shows the unfiltered catalog and submits labeled combined filters by keyboard, then resets', async () => {
    api.mockResolvedValue({ items: [item] });
    const user = userEvent.setup();
    render(<EquipmentCatalog canBorrow />);
    expect(await screen.findByRole('heading', { name: 'Camera' })).toBeVisible();
    expect(api).toHaveBeenCalledWith('/assets');
    const search = screen.getByRole('searchbox', { name: 'Search equipment' });
    await user.type(search, '  cam  ');
    await user.type(screen.getByRole('textbox', { name: 'Category' }), 'Media');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Availability' }), 'true');
    await user.keyboard('{Tab}{Enter}');
    await waitFor(() => expect(api).toHaveBeenLastCalledWith('/assets?q=cam&category=Media&available=true'));
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    await waitFor(() => expect(api).toHaveBeenLastCalledWith('/assets'));
    expect(search).toHaveValue('');
    expect(search).toHaveFocus();
    expect(screen.getByRole('textbox', { name: 'Category' })).toHaveValue('');
    expect(screen.getByRole('combobox', { name: 'Availability' })).toHaveValue('');
  });
  it('shows loading, no-match, error and retry while retaining the applied query', async () => {
    let resolve!: (value: unknown) => void;
    api.mockResolvedValueOnce({ items: [item] }).mockImplementationOnce(() => new Promise(r => { resolve = r; }))
      .mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce({ items: [item] });
    render(<EquipmentCatalog canBorrow={false} />);
    await screen.findByRole('heading', { name: 'Camera' });
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search equipment' }), { target: { value: 'none' } });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    expect(screen.getByRole('status')).toHaveTextContent('Loading');
    await act(async () => resolve({ items: [] }));
    expect(await screen.findByText('No equipment matches your filters.')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Offline');
    fireEvent.click(screen.getByRole('button', { name: 'Retry catalog' }));
    expect(await screen.findByRole('heading', { name: 'Camera' })).toBeVisible();
    expect(api).toHaveBeenLastCalledWith('/assets?q=none');
  });
  it('ignores an older response after a newer filtered request', async () => {
    let old!: (value: unknown) => void;
    api.mockResolvedValueOnce({ items: [item] }).mockImplementationOnce(() => new Promise(r => { old = r; }))
      .mockResolvedValueOnce({ items: [] });
    render(<EquipmentCatalog canBorrow />);
    await screen.findByRole('heading', { name: 'Camera' });
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'old' } });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'new' } });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    expect(await screen.findByText('No equipment matches your filters.')).toBeVisible();
    await act(async () => old({ items: [item] }));
    expect(screen.queryByRole('heading', { name: 'Camera' })).not.toBeInTheDocument();
  });
});
