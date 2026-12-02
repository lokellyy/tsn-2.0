import { screen, fireEvent, waitFor, within } from '@testing-library/react';
import { vi } from 'vitest';
import { renderPage } from '../../test/utils.jsx';
import Events from '../Events.jsx';
import api from '../../services/api.js';

vi.mock('react-leaflet', () => import('../../test/leafletMock.jsx'));
vi.mock('../../services/api.js', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const soon = new Date(Date.now() + 3 * 3600e3).toISOString();
const event = {
  _id: 'e1', title: 'Rooftop Party', startDate: soon, category: 'party',
  creator: { _id: 'host' }, location: { venue: 'Sky Lounge', coordinates: [-73.98, 40.74] },
  attendees: [], goingCount: 4, interestedCount: 1, myStatus: null,
  friendsGoing: [{ _id: 'f1', displayName: 'Jordan Wu' }, { _id: 'f2', displayName: 'Casey Kim' }],
};

beforeEach(() => {
  vi.clearAllMocks();
  api.get.mockImplementation((url) => {
    if (url === '/events/invites/me') {
      return Promise.resolve({ data: { invites: [{ _id: 'i1', from: { displayName: 'Jordan Wu' }, event }] } });
    }
    if (url === '/users/me/friends') return Promise.resolve({ data: { friends: [{ _id: 'f3', displayName: 'Sam Park' }] } });
    if (url.startsWith('/events')) return Promise.resolve({ data: { events: [event] } });
    return Promise.resolve({ data: {} });
  });
  api.post.mockResolvedValue({ data: { invited: 1 } });
});

describe('Events page', () => {
  it('shows server counts and friends going', async () => {
    renderPage(<Events />);
    expect(await screen.findByText('Jordan Wu and 1 other friend are going')).toBeInTheDocument();
    expect(screen.getByText('4 going · 1 interested')).toBeInTheDocument();
  });

  it('accepts an invite', async () => {
    renderPage(<Events />);
    const invites = await screen.findByTestId('invites');
    fireEvent.click(within(invites).getByRole('button', { name: "I'm going" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/events/invites/i1/respond', { status: 'going' }));
    await waitFor(() => expect(screen.queryByTestId('invites')).not.toBeInTheDocument());
    expect(await screen.findByText('5 going · 1 interested')).toBeInTheDocument();
  });

  it('invites a friend after RSVPing', async () => {
    api.post.mockImplementation((url) =>
      Promise.resolve({ data: url.endsWith('/attend') ? { status: 'going' } : { invited: 1 } }));
    renderPage(<Events />);
    await screen.findByText('Rooftop Party');
    expect(screen.queryByRole('button', { name: 'Invite friends' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Going' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Invite friends' }));
    fireEvent.click(await screen.findByText('Sam Park'));
    fireEvent.click(screen.getByRole('button', { name: 'Invite 1' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/events/e1/invite', { userIds: ['f3'] }));
  });

  it('requires a map pin before creating an event', async () => {
    renderPage(<Events />);
    fireEvent.click(await screen.findByRole('button', { name: /Create/ }));
    expect(await screen.findByText('Tap the map to place your event')).toBeInTheDocument();
  });
});
