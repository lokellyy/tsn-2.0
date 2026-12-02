import { screen, fireEvent } from '@testing-library/react';
import { vi } from 'vitest';
import { renderPage } from '../../test/utils.jsx';
import MapPage from '../Map.jsx';
import api from '../../services/api.js';

vi.mock('react-leaflet', () => import('../../test/leafletMock.jsx'));
vi.mock('../../services/api.js', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));

const tonight = new Date();
tonight.setHours(21, 0, 0, 0);

const events = [
  {
    _id: 'e1',
    title: 'Rooftop Party',
    startDate: tonight.toISOString(),
    location: { coordinates: [-73.98, 40.74], venue: 'Sky Lounge' },
    attendees: [{ user: { _id: 'u1' }, status: 'going' }, { user: { _id: 'u2' }, status: 'going' }, { user: { _id: 'u3' }, status: 'interested' }],
  },
];

const friends = [
  { _id: 'f1', username: 'jordan', displayName: 'Jordan Wu', location: { coordinates: [-73.99, 40.73], city: 'New York' } },
];

function mockApi({ nearby = [], tonightEvents = events } = {}) {
  api.get.mockImplementation((url) => {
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
});
