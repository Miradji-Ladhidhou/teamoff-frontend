import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CongesPage from './CongesPage';
import { congesService } from '../../services/api';

jest.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'manager', role: 'manager' }, isAdmin: () => false }),
}));
jest.mock('../../hooks/useAlert', () => ({
  useAlert: () => ({ error: jest.fn(), success: jest.fn(), info: jest.fn() }),
}));
jest.mock('../../services/api', () => ({
  congesService: { getAll: jest.fn(), getValidationOverlap: jest.fn() },
  entreprisesService: { getPolitique: jest.fn() },
}));

const currentYear = new Date().getFullYear();
const conges = [
  {
    id: 'approved',
    statut: 'valide_final',
    conge_type: 'Congé approuvé',
    date_debut: `${currentYear - 1}-01-01`,
    date_fin: `${currentYear - 1}-01-03`,
    date_demande: `${currentYear - 2}-10-01`,
    utilisateur_nom: 'Charlie Exemple',
  },
  {
    id: 'pending-far',
    statut: 'en_attente_manager',
    conge_type: 'Demande éloignée',
    date_debut: `${currentYear + 2}-06-01`,
    date_fin: `${currentYear + 2}-06-05`,
    date_demande: `${currentYear - 2}-11-01`,
    manager_can_validate: false,
    utilisateur_id: 'employee-b',
    utilisateur_nom: 'Zoé Exemple',
  },
  {
    id: 'pending-near',
    statut: 'en_attente_manager',
    conge_type: 'Demande proche',
    date_debut: `${currentYear + 1}-06-01`,
    date_fin: `${currentYear + 1}-06-05`,
    date_demande: `${currentYear - 2}-12-01`,
    manager_can_validate: true,
    utilisateur_id: 'employee-a',
    utilisateur_nom: 'Alice Exemple',
  },
];

beforeEach(() => {
  jest.clearAllMocks();
  congesService.getAll.mockResolvedValue({ data: { items: conges } });
  congesService.getValidationOverlap.mockResolvedValue({ data: { has_overlap: false } });
});

test('le tri accessible place les demandes à traiter puis les congés dont le début est le plus proche', async () => {
  render(<MemoryRouter><CongesPage /></MemoryRouter>);

  const sortSelect = screen.getByLabelText('Trier par');
  expect(sortSelect).toHaveValue('priorite__asc');
  expect(within(sortSelect).getAllByRole('option')).toHaveLength(3);
  expect(await screen.findByRole('status')).toHaveTextContent('3 résultats');

  const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1);
  expect(rows[0]).toHaveTextContent('Demande proche');
  expect(rows[1]).toHaveTextContent('Demande éloignée');
  expect(rows[2]).toHaveTextContent('Congé approuvé');

  fireEvent.change(sortSelect, { target: { value: 'date_demande__desc' } });
  const sortedRows = within(screen.getByRole('table')).getAllByRole('row').slice(1);
  expect(sortedRows[0]).toHaveTextContent('Demande proche');
  expect(sortedRows[1]).toHaveTextContent('Demande éloignée');
});

test('la recherche filtre par nom ou type et les filtres rapides affinent les congés', async () => {
  render(<MemoryRouter><CongesPage /></MemoryRouter>);
  const search = screen.getByRole('searchbox', { name: 'Rechercher un employé ou un type de congé' });

  await screen.findByRole('status');
  fireEvent.change(search, { target: { value: 'alice' } });
  expect(screen.getByRole('status')).toHaveTextContent('1 résultat');
  expect(within(screen.getByRole('table')).getByText('Demande proche')).toBeInTheDocument();

  fireEvent.change(search, { target: { value: 'Congé approuvé' } });
  expect(within(screen.getByRole('table')).getByText('Congé approuvé')).toBeInTheDocument();
  fireEvent.change(search, { target: { value: '' } });

  fireEvent.click(screen.getByRole('button', { name: 'À traiter' }));
  expect(screen.getByRole('button', { name: 'À traiter' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('status')).toHaveTextContent('1 résultat');
  expect(within(screen.getByRole('table')).getByText('Demande proche')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'À traiter' }));
  fireEvent.click(screen.getByRole('button', { name: 'À venir' }));
  expect(screen.getByRole('status')).toHaveTextContent('2 résultats');
});
