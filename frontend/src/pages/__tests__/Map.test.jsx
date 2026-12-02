import { screen, fireEvent, waitFor, within } from '@testing-library/react';
import { vi } from 'vitest';
import { renderPage } from '../../test/utils.jsx';
import MapPage from '../Map.jsx';
import api from '../../services/api.js';

vi.mock('react-leaflet', () => import('../../test/leafletMock.jsx'));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('../../services/api.js', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));

const tonight = new Date();
tonight.setHours(21, 0, 0, 0);

const events = [
  {
    _id: 'e1',
    title: 'Rooftop Party',
    startDate: tonight.toISOString(),
    location: { coordinates: [-73.98, 40.74], venue: 'Sky Lounge' },
    attendees: [{ user: { _id: 'u1', displayName: 'Jordan Wu' }, status: 'going' }],
    goingCount: 2,
    interestedCount: 1,
    myStatus: null,
    friendsGoing: [{ _id: 'u1', displayName: 'Jordan Wu' }],
  },
];

const friends = [
  { _id: 'f1', username: 'jordan', displayName: 'Jordan Wu', location: { coordinates: [-73.99, 40.73], city: 'New York' } },
];

const OFF = { visibility: 'off', precision: 'approximate', sharing: false, expiresAt: null };
const LIVE = { visibility: 'friends', precision: 'approximate', sharing: true, expiresAt: new Date(Date.now() + 4 * 3600e3).toISOString() };

function mockApi({ nearby = [], tonightEvents = events, status = OFF } = {}) {
  api.put.mockImplementation((url, body) => {
    if (url === '/users/settings/location') return Promise.resolve({ data: { location: { ...status, ...body, sharing: false } } });
    if (url === '/users/me/location') return Promise.resolve({ data: { location: LIVE, stored: true } });
    return Promise.resolve({ data: {} });
  });
  api.get.mockImplementation((url) => {
    if (url === '/users/me/location') return Promise.resolve({ data: { location: status } });
    if (url.startsWith('/users/nearby')) return Promise.resolve({ data: { users: nearby } });
    if (url.startsWith('/events/tonight')) return Promise.resolve({ data: { events: tonightEvents } });
    return Promise.resolve({ data: {} });
  });
}

function mockGeolocation(ok = true) {
  Object.defineProperty(global.navigator, 'geolocation', {
    configurable: true,
    value: {
      getCurrentPosition: (success, fail) =>
        ok ? success({ coords: { latitude: 40.73, longitude: -73.99 } }) : fail(new Error('denied')),
    },
  });
}

describe('Map page', () => {
  beforeEach(() => vi.clearAllMocks());

  it('loads nearby friends and tonight events for the current location', async () => {
    mockGeolocation();
    mockApi({ nearby: friends });
    renderPage(<MapPage />);

    expect(await screen.findByText('Jordan Wu')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith(expect.stringContaining('/users/nearby?lat=40.73&lng=-73.99'));
    expect(api.get).toHaveBeenCalledWith(expect.stringContaining('/events/tonight?lat=40.73&lng=-73.99'));
  });

  it('shows an empty state when no friends are nearby', async () => {
    mockGeolocation();
    mockApi();
    renderPage(<MapPage />);
    expect(await screen.findByText('No friends nearby')).toBeInTheDocument();
  });

  it("lists tonight's events with going counts", async () => {
    mockGeolocation();
    mockApi();
    renderPage(<MapPage />);

    fireEvent.click(await screen.findByRole('button', { name: /Tonight's Events/ }));
    expect(screen.getAllByText('Rooftop Party').length).toBeGreaterThan(0);
    expect(screen.getByText('2 going')).toBeInTheDocument();
  });

  it('still loads events when location is denied', async () => {
    mockGeolocation(false);
    mockApi();
    renderPage(<MapPage />);

    fireEvent.click(await screen.findByRole('button', { name: /Tonight's Events/ }));
    expect(api.get).toHaveBeenCalledWith('/events/tonight');
    expect(screen.getAllByText('Rooftop Party').length).toBeGreaterThan(0);
  });

  it('does not send my location when sharing is off', async () => {
    mockGeolocation();
    mockApi({ status: OFF });
    renderPage(<MapPage />);
    expect(await screen.findByText('Your location is hidden')).toBeInTheDocument();
    expect(api.put).not.toHaveBeenCalledWith('/users/me/location', expect.anything());
  });

  it('sends my location when sharing is on and shows until when', async () => {
    mockGeolocation();
    mockApi({ status: LIVE });
    renderPage(<MapPage />);
    expect(await screen.findByText(/Sharing an approximate spot with friends until/)).toBeInTheDocument();
    expect(api.put).toHaveBeenCalledWith('/users/me/location', { lat: 40.73, lng: -73.99 });
  });

  it('turns sharing on from the map', async () => {
    mockGeolocation();
    mockApi({ status: OFF });
    renderPage(<MapPage />);
    await screen.findByText('Your location is hidden');

    fireEvent.click(within(screen.getByRole('group', { name: 'Who can see my location' })).getByRole('button', { name: 'Friends' }));
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('/users/settings/location', { visibility: 'friends' }));
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('/users/me/location', { lat: 40.73, lng: -73.99 }));
    expect(await screen.findByText(/Sharing an approximate spot with friends/)).toBeInTheDocument();
  });

  it('marks approximate locations in the popup', async () => {
    mockGeolocation();
    mockApi({ nearby: [{ ...friends[0], location: { ...friends[0].location, approximate: true } }] });
    renderPage(<MapPage />);
    expect(await screen.findByText(/approximate area/)).toBeInTheDocument();
  });

  it('loads events without location when the browser has no geolocation', async () => {
    Object.defineProperty(global.navigator, 'geolocation', { configurable: true, value: undefined });
    mockApi();
    renderPage(<MapPage />);
    fireEvent.click(await screen.findByRole('button', { name: /Tonight's Events/ }));
    expect(api.get).toHaveBeenCalledWith('/events/tonight');
  });

  it("lets me tap an event, say I'm going, and invite friends", async () => {
    mockGeolocation();
    mockApi();
    api.post.mockResolvedValue({ data: { status: 'going', attendeeCount: 3 } });
    renderPage(<MapPage />);

    fireEvent.click(await screen.findByRole('button', { name: /Tonight's Events/ }));
    expect(screen.getByText('1 friend going')).toBeInTheDocument();
    fireEvent.click(screen.getAllByText('Rooftop Party').at(-1));

    const card = await screen.findByTestId('selected-event');
    expect(within(card).getByText('Jordan Wu is going')).toBeInTheDocument();
    expect(within(card).queryByText('Invite friends')).not.toBeInTheDocument();

    fireEvent.click(within(card).getByRole('button', { name: "I'm going" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/events/e1/attend', { status: 'going' }));
    expect(await within(card).findByText('3 going')).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: "✓ I'm going" })).toBeInTheDocument();

    fireEvent.click(within(card).getByRole('button', { name: 'Invite friends' }));
    expect(await screen.findByRole('dialog', { name: 'Invite friends' })).toBeInTheDocument();
  });
});
