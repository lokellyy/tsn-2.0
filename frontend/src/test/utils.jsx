import { render } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';

// Renders a page with a small Redux store (auth only) and a router.
export function renderPage(ui, { user = { _id: 'me', username: 'me', displayName: 'Me' } } = {}) {
  const store = configureStore({
    reducer: { auth: (state = { user, token: 'test-token' }) => state },
  });
  return render(
    <Provider store={store}>
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>{ui}</MemoryRouter>
    </Provider>
  );
}
