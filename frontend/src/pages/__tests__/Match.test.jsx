import { screen, fireEvent, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { renderPage } from '../../test/utils.jsx';
import Match from '../Match.jsx';
import api from '../../services/api.js';

vi.mock('../../services/api.js', () => ({ default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const questions = [
  { id: 'q1', question: 'How do you spend your ideal weekend?', options: ['Outdoors & adventure', 'Relaxing at home'] },
  { id: 'q2', question: 'What best describes your personality?', options: ['Total introvert', 'Ambivert'] },
];

const candidates = [
  { _id: 'c1', username: 'taylor', displayName: 'Taylor Blake', compatibilityScore: 82, sharedInterests: ['Music'], sharedValues: [], sharedEvents: [{ _id: 'e1', title: 'Rooftop Party' }], matchingProfile: { interests: ['Music'] } },
  { _id: 'c2', username: 'casey', displayName: 'Casey Kim', compatibilityScore: 35, sharedInterests: [], sharedValues: [], matchingProfile: { interests: [] } },
];

beforeEach(() => {
  vi.clearAllMocks();
  api.get.mockImplementation((url) => {
    if (url === '/matches/questionnaire') return Promise.resolve({ data: { questions } });
    if (url.startsWith('/matches/candidates')) return Promise.resolve({ data: { candidates } });
    if (url.startsWith('/matches')) return Promise.resolve({ data: { matches: [] } });
    return Promise.resolve({ data: {} });
  });
  api.post.mockResolvedValue({ data: { isMatch: false } });
});

describe('Match page', () => {
  it('walks a new user through the questionnaire and submits answers', async () => {
    renderPage(<Match />, { user: { _id: 'me', matchingProfile: { questionnaireDone: false } } });

    fireEvent.click(await screen.findByText('Outdoors & adventure'));
    fireEvent.click(await screen.findByText('Ambivert'));
    fireEvent.click(await screen.findByText('Music'));
    fireEvent.click(screen.getByText(/Find My Matches/));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/matches/questionnaire', {
        answers: { q1: 'Outdoors & adventure', q2: 'Ambivert' },
        lookingFor: 'all',
        interests: ['Music'],
      })
    );
    expect(await screen.findByText('Taylor Blake')).toBeInTheDocument();
  });

  it('shows candidates with their compatibility scores', async () => {
    renderPage(<Match />, { user: { _id: 'me', matchingProfile: { questionnaireDone: true } } });

    expect(await screen.findByText('Taylor Blake')).toBeInTheDocument();
    expect(screen.getByText('Casey Kim')).toBeInTheDocument();
    expect(screen.getByText('2 people to explore')).toBeInTheDocument();
    expect(screen.getByText(/You're both going to Rooftop Party/)).toBeInTheDocument();
    expect(screen.getAllByTestId('shared-events')).toHaveLength(1);
    expect(api.get).toHaveBeenCalledWith('/matches/candidates?type=romantic');
  });

  it('reloads candidates when switching to Friends', async () => {
    renderPage(<Match />, { user: { _id: 'me', matchingProfile: { questionnaireDone: true } } });
    await screen.findByText('Taylor Blake');
    fireEvent.click(screen.getByRole('button', { name: /Friends/ }));
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/matches/candidates?type=friendship'));
  });
});
