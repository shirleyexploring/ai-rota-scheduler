import { render, screen } from '@testing-library/react';
import App from './App';

test('renders Cafe Rota Scheduler heading', () => {
  render(<App />);
  const headingElement = screen.getByText(/Cafe Rota Scheduler/i);
  expect(headingElement).toBeInTheDocument();
});

test('renders Step 1: Add Employees', () => {
  render(<App />);
  const stepHeading = screen.getByText(/Step 1: Add Employees/i);
  expect(stepHeading).toBeInTheDocument();
});
