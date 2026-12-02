import './jours-feries.css';
import '../../styles/settings.css';
import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Button, Table, Spinner, Form, Modal } from 'react-bootstrap';
import { FaCalendarTimes, FaPlus, FaEdit, FaTrash } from 'react-icons/fa';
import { useAuth } from '../../contexts/AuthContext';
import { joursFeriesService, entreprisesService } from '../../services/api';
import { useAlert, useConfirmation } from '../../hooks/useAlert';
import { useAsyncAction } from '../../hooks/useAsyncAction';
import AsyncButton from '../../components/AsyncButton';

const JoursFeriesPage = () => {
  const { confirm } = useConfirmation();
  const { user } = useAuth();
  const [joursFeries, setJoursFeries] = useState([]);
  const [loading, setLoading] = useState(true);
  const alert = useAlert();
  const [success, setSuccess] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingJourFerie, setEditingJourFerie] = useState(null);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [selectedJourFerieDetails, setSelectedJourFerieDetails] = useState(null);
  const [entreprises, setEntreprises] = useState([]);
  const [selectedEntrepriseId, setSelectedEntrepriseId] = useState('');
  const [filterYear, setFilterYear] = useState(new Date().getFullYear());
  const [importYear, setImportYear] = useState(new Date().getFullYear());
  const [importCountry, setImportCountry] = useState('FR');
  const [formData, setFormData] = useState({
    date: '',
    libelle: '',
    recurrent: false,
    est_travail: false,
  });
  const [recalcul, setRecalcul] = useState(null);
  const [recalculLoading, setRecalculLoading] = useState(false);
  const saveAction = useAsyncAction();
  const importNationalAction = useAsyncAction();
  const repairRecurrenceAction = useAsyncAction();
  const deleteAction = useAsyncAction();

  useEffect(() => {
    if (user?.role === 'super_admin') {
      loadEntreprises();
    } else {
      loadJoursFeries({ year: filterYear });
    }
  }, []);

  useEffect(() => {
    if (user?.role !== 'super_admin' || !selectedEntrepriseId) return;
    let cancelled = false;
    const run = async () => {
      setLoading(true);
      try {
        const response = await joursFeriesService.getAll({ entreprise_id: selectedEntrepriseId, year: filterYear });
        if (!cancelled) setJoursFeries(Array.isArray(response.data) ? response.data : []);
      } catch (err) {
        console.error('Erreur chargement jours fériés:', err);
        if (!cancelled) alert.error('Erreur lors du chargement des jours fériés');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    run();
    return () => { cancelled = true; };
  }, [selectedEntrepriseId, filterYear, user?.role]);

  useEffect(() => {
    if (!success) return;
    alert.showSuccessModal(success, { autoCloseMs: 4000 });
    setSuccess('');
  }, [success, alert]);

  const loadEntreprises = async () => {
    try {
      setLoading(true);
      const response = await entreprisesService.getAll();
      const list = Array.isArray(response.data) ? response.data : [];
      setEntreprises(list);

      if (list.length > 0) {
        setSelectedEntrepriseId((prev) => prev || list[0].id);
      } else {
        setJoursFeries([]);
        setLoading(false);
      }
    } catch (err) {
      console.error('Erreur chargement entreprises:', err);
      alert.error('Erreur lors du chargement des entreprises');
      setLoading(false);
    }
  };

  const loadJoursFeries = async (params = {}) => {
    try {
      setLoading(true);
      const response = await joursFeriesService.getAll(params);
      setJoursFeries(Array.isArray(response.data) ? response.data : []);
    } catch (err) {
      console.error('Erreur chargement jours fériés:', err);
      alert.error('Erreur lors du chargement des jours fériés');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await saveAction.run(async () => {
      try {
        setSuccess('');

        const payload = {
          ...formData,
          entreprise_id: user?.role === 'super_admin' ? selectedEntrepriseId : undefined,
        };

        if (editingJourFerie) {
          await joursFeriesService.update(editingJourFerie.id, payload);
        } else {
          await joursFeriesService.create(payload);
        }
        setShowModal(false);
        setEditingJourFerie(null);
        setFormData({ date: '', libelle: '', recurrent: false, est_travail: false });
        await loadJoursFeries(user?.role === 'super_admin' ? { entreprise_id: selectedEntrepriseId, year: filterYear } : { year: filterYear });
        setSuccess('Jour férié enregistré avec succès.');
      } catch (err) {
        console.error('Erreur sauvegarde jour férié:', err);
        alert.error(err.response?.data?.message || 'Erreur lors de la sauvegarde du jour férié');
      }
    });
  };

  const handleEdit = (jourFerie) => {
    setEditingJourFerie(jourFerie);
    setFormData({
      date: jourFerie.date.split('T')[0],
      libelle: jourFerie.libelle,
      recurrent: Boolean(jourFerie.recurrent),
      est_travail: Boolean(jourFerie.est_travail),
    });
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    confirm({
      title: 'Supprimer ce jour férié ?',
      description: 'Cette action est irréversible et affectera les calculs de congés des utilisateurs.',
      confirmLabel: 'Supprimer définitivement',
      cancelLabel: 'Annuler',
      danger: true,
      onConfirm: async () => {
        await deleteAction.run(async () => {
          try {
            await joursFeriesService.delete(id, user?.role === 'super_admin' ? { entreprise_id: selectedEntrepriseId } : {});
            await loadJoursFeries(user?.role === 'super_admin' ? { entreprise_id: selectedEntrepriseId, year: filterYear } : { year: filterYear });
            alert.success('Jour férié supprimé.');
          } catch (err) {
            console.error('Erreur suppression jour férié:', err);
            alert.error(err.response?.data?.message || 'Erreur lors de la suppression du jour férié');
          }
        });
      }
    });
  };

  const handleNew = () => {
    setEditingJourFerie(null);
    setFormData({ date: '', libelle: '', recurrent: false, est_travail: false });
    setShowModal(true);
  };

  const openDetailsModal = (jourFerie) => {
    setSelectedJourFerieDetails(jourFerie);
    setShowDetailsModal(true);
  };

  const closeDetailsModal = () => {
    setShowDetailsModal(false);
    setSelectedJourFerieDetails(null);
  };

  const handleImportNational = async () => {
    await importNationalAction.run(async () => {
      try {
        setSuccess('');

        if (importYear < 2000 || importYear > 2100) {
          alert.error('Veuillez saisir une année valide entre 2000 et 2100.');
          return;
        }

        if (!/^[A-Z]{2}$/.test(importCountry)) {
          alert.error('Le code pays doit contenir exactement 2 lettres, par exemple FR.');
          return;
        }

        if (user?.role === 'super_admin' && !selectedEntrepriseId) {
          alert.error('Sélectionnez une entreprise avant de lancer l\'import API.');
          return;
        }

        const params = user?.role === 'super_admin' ? { entreprise_id: selectedEntrepriseId } : {};
        const response = await joursFeriesService.importNational(importYear, { country: importCountry }, params);

        await handleImportSuccess(response);
      } catch (err) {
        console.error('Erreur import jours fériés:', err);
        alert.error(err.response?.data?.message || 'Erreur lors de l\'import des jours fériés nationaux');
      }
    });
  };

  const handleRepairRecurrence = async () => {
    await repairRecurrenceAction.run(async () => {
      try {
        const params = user?.role === 'super_admin' ? { entreprise_id: selectedEntrepriseId } : {};
        const response = await joursFeriesService.repairRecurrence({ country: importCountry }, params);
        const { fixed, message } = response.data;
        if (fixed > 0) {
          await loadJoursFeries(user?.role === 'super_admin' ? { entreprise_id: selectedEntrepriseId, year: filterYear } : { year: filterYear });
        }
        setSuccess(message);
      } catch (err) {
        alert.error(err.response?.data?.message || 'Erreur lors de la réparation des récurrences');
      }
    });
  };

  // Pour un férié récurrent, projeter la date sur filterYear pour l'affichage
  const getEffectiveDate = (jf) => {
    const raw = String(jf.date || '').slice(0, 10);
    if (!jf.recurrent) return raw;
    // Remplacer l'année stockée par l'année du filtre courant
    return `${filterYear}-${raw.slice(5)}`;
  };

  const formatDate = (dateString, { withYear = true, withWeekday = true } = {}) => {
    if (!dateString) return '-';
    const parts = String(dateString).slice(0, 10).split('-').map(Number);
    if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return '-';
    const [year, month, day] = parts;
    const options = { month: 'long', day: 'numeric' };
    if (withWeekday) options.weekday = 'long';
    if (withYear) options.year = 'numeric';
    return new Date(year, month - 1, day).toLocaleDateString('fr-FR', options);
  };

  const formatJfDate = (jf) => {
    const effective = getEffectiveDate(jf);
    if (jf.recurrent) {
      return formatDate(effective, { withYear: false });
    }
    return formatDate(effective);
  };

  const canManage = user?.role === 'admin_entreprise' || user?.role === 'super_admin';

  const handleRecalcul = async (dryRun) => {
    const entrepriseId = user?.role === 'super_admin' ? selectedEntrepriseId : user?.entreprise_id;
    if (!entrepriseId) return;
    try {
      setRecalculLoading(true);
      const res = await entreprisesService.recalculConges(entrepriseId, dryRun);
      setRecalcul({ ...res.data, dryRun });
    } catch (err) {
      alert.error(err.response?.data?.message || 'Erreur lors du recalcul');
    } finally {
      setRecalculLoading(false);
    }
  };

  const handleImportSuccess = async (response) => {
    const d = response.data;
    const parts = [];
    if (d?.imported > 0) parts.push(`${d.imported} ajouté(s)`);
    if (d?.updated_recurrent > 0) parts.push(`${d.updated_recurrent} passé(s) en récurrent`);
    if (d?.skipped > 0) parts.push(`${d.skipped} ignoré(s)`);
    const detail = parts.length > 0 ? ` (${parts.join(', ')})` : '';
    const msg = `Import terminé${detail}. Les fériés à date fixe (Noël, 1er janvier…) sont automatiquement marqués récurrents.`;
    await loadJoursFeries(user?.role === 'super_admin' ? { entreprise_id: selectedEntrepriseId, year: filterYear } : { year: filterYear });
    setSuccess(msg);
  };

  if (loading) {
    return (
      <Container fluid="sm" className="page-loading">
        <div className="text-center">
          <Spinner animation="border" variant="primary" className="mb-3" />
          <p className="text-muted">Chargement des jours fériés...</p>
        </div>
      </Container>
    );
  }

  return (
    <Container fluid="sm">
      <div className="page-title-bar">
        <span className="section-title-bar__text">Jours fériés</span>
        {canManage && (
          <div className="d-flex gap-2">
            <Button variant="outline-secondary" onClick={() => setShowInfoModal(true)}>
              Info
            </Button>
            <Button
              variant="primary"
              onClick={handleNew}
              className="d-flex align-items-center justify-content-center"
            >
              <FaPlus className="me-2" />
              Nouveau
            </Button>
          </div>
        )}
      </div>

      {canManage && (
        <div className="filters-panel mb-3">
          {/* Filtre de la liste */}
          <Row className="g-3 align-items-end mb-3 holiday-filters-row">
            {user?.role === 'super_admin' && (
              <Col xs={12} md={5}>
                <Form.Label>Entreprise</Form.Label>
                <Form.Select
                  value={selectedEntrepriseId}
                  onChange={(e) => setSelectedEntrepriseId(e.target.value)}
                >
                  {entreprises.map((e) => (
                    <option key={e.id} value={e.id}>{e.nom}</option>
                  ))}
                </Form.Select>
              </Col>
            )}
            <Col xs={6} md={user?.role === 'super_admin' ? 3 : 4}>
              <Form.Label>Afficher pour l'année</Form.Label>
              <Form.Control
                type="number"
                value={filterYear}
                onChange={(e) => setFilterYear(Number(e.target.value))}
                min={2000}
                max={2100}
              />
            </Col>
            <Col xs={6} md={user?.role === 'super_admin' ? 4 : 8} className="d-flex align-items-end">
              <div className="text-muted small">
                Les fériés récurrents s'affichent pour chaque année sans duplication.
              </div>
            </Col>
          </Row>

          {/* Import API */}
          <hr className="my-2" />
          <Row className="g-3 align-items-end">
            <Col xs={6} md={user?.role === 'super_admin' ? 2 : 3}>
              <Form.Label>Année import</Form.Label>
              <Form.Control
                type="number"
                value={importYear}
                onChange={(e) => setImportYear(Number(e.target.value))}
              />
            </Col>
            <Col xs={6} md={user?.role === 'super_admin' ? 2 : 3}>
              <Form.Label>Pays</Form.Label>
              <Form.Control
                type="text"
                value={importCountry}
                onChange={(e) => setImportCountry(e.target.value.toUpperCase())}
                maxLength={2}
              />
            </Col>
            <Col xs={12} md={user?.role === 'super_admin' ? 3 : 6}>
              <AsyncButton
                variant="outline-primary"
                onClick={handleImportNational}
                disabled={user?.role === 'super_admin' && !selectedEntrepriseId}
                className="w-100"
                action={importNationalAction}
                loadingText="Import en cours..."
              >
                Importer via API officielle
              </AsyncButton>
            </Col>
          </Row>
          <div className="text-muted small mt-2">
            L'import ajoute les jours fériés officiels pour l'année et le pays sélectionnés.
            Les dates déjà couvertes par un férié récurrent sont automatiquement ignorées.
          </div>

          {/* Réparation rétroactive des récurrences */}
          <hr className="my-2" />
          <Row className="g-3 align-items-end">
            <Col xs={12} md={user?.role === 'super_admin' ? 5 : 8}>
              <AsyncButton
                variant="outline-secondary"
                onClick={handleRepairRecurrence}
                disabled={user?.role === 'super_admin' && !selectedEntrepriseId}
                className="w-100"
                action={repairRecurrenceAction}
                loadingText="Réparation en cours..."
              >
                🔧 Réparer les récurrences
              </AsyncButton>
            </Col>
          </Row>
          <div className="text-muted small mt-2">
            Détecte automatiquement les fériés à date fixe (même mois+jour sur plusieurs années ou via l'API officielle) et les marque comme récurrents pour qu'ils s'affichent sur tous les calendriers futurs.
          </div>

          {/* Recalcul des soldes */}
          <hr className="my-2" />
          <div className="jours-feries-recalcul-actions d-flex align-items-center gap-2 mb-2">
            <Button
              variant="outline-secondary"
              size="sm"
              onClick={() => handleRecalcul(true)}
              disabled={recalculLoading || (user?.role === 'super_admin' && !selectedEntrepriseId)}
            >
              {recalculLoading ? <Spinner size="sm" className="me-1" /> : null}
              Simuler le recalcul des soldes
            </Button>
            <Button
              variant="outline-warning"
              size="sm"
              onClick={() => handleRecalcul(false)}
              disabled={recalculLoading || (user?.role === 'super_admin' && !selectedEntrepriseId)}
            >
              Appliquer le recalcul des soldes
            </Button>
          </div>
          <div className="text-muted small mb-2">
            Recalcule les jours ouvrés des congés et réservations en cours en tenant compte des nouveaux fériés.
          </div>
          {recalcul && (
            <div className={`alert alert-${recalcul.dryRun ? 'info' : 'success'} py-2 mb-0`}>
              <strong>{recalcul.dryRun ? 'Simulation' : 'Recalcul appliqué'}</strong> — {recalcul.nb_modifies ?? 0} congé(s) modifié(s)
              {recalcul.resultats?.length > 0 && (
                <ul className="mb-0 mt-1 small">
                  {recalcul.resultats.slice(0, 10).map((r, i) => (
                    <li key={i}>{r.email} — {r.type} : {r.ancien}j → {r.nouveau}j (Δ {r.delta > 0 ? '+' : ''}{r.delta}j)</li>
                  ))}
                  {recalcul.resultats.length > 10 && <li>… et {recalcul.resultats.length - 10} autres</li>}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      <div className="conges-list-wrap">
        {joursFeries.length === 0 ? (
          <div className="text-center py-5">
            <FaCalendarTimes size={48} className="text-muted mb-3" />
            <h5 className="text-muted">Aucun jour férié</h5>
            <p className="text-muted">Aucun jour férié n'est configuré</p>
            {canManage && (
              <Button variant="primary" onClick={handleNew} className="w-100 w-sm-auto">
                <FaPlus className="me-2" />
                Ajouter le premier jour férié
              </Button>
            )}
          </div>
        ) : (
          <>
            <div className="d-md-none mobile-card-list px-3 py-2">
              {joursFeries.map((jourFerie) => (
                <div key={`mobile-${jourFerie.id}`} className="mobile-card-list__item">
                  <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                    <div>
                      <div className="fw-semibold">{jourFerie.libelle}</div>
                      <div className="small text-muted">
                        {formatJfDate(jourFerie)}
                        {jourFerie.recurrent && <span className="ms-1 badge info" style={{ fontSize: '10px' }}>chaque année</span>}
                      </div>
                    </div>
                  </div>
                  <div className="d-flex gap-2">
                    <Button
                      variant="outline-secondary"
                      size="sm"
                      className="flex-fill justify-content-center"
                      onClick={() => openDetailsModal(jourFerie)}
                    >
                      Detail
                    </Button>
                    {canManage && (
                      <Button
                        variant="outline-primary"
                        size="sm"
                        className="flex-fill justify-content-center"
                        onClick={() => handleEdit(jourFerie)}
                      >
                        <FaEdit className="me-1" />
                        Modifier
                      </Button>
                    )}
                    {canManage && (
                      <Button
                        variant="outline-danger"
                        size="sm"
                        className="flex-fill justify-content-center"
                        onClick={() => handleDelete(jourFerie.id)}
                        disabled={deleteAction.isRunning}
                      >
                        <FaTrash className="me-1" />
                        Supprimer
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="table-responsive d-none d-md-block">
              <Table hover className="mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Date</th>
                    <th>Libellé</th>
                    <th>Type</th>
                    <th>Récurrent</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {joursFeries.map((jourFerie) => (
                    <tr key={jourFerie.id}>
                      <td>
                        <div>{formatJfDate(jourFerie)}</div>
                        {jourFerie.recurrent && (
                          <div className="text-muted" style={{ fontSize: '11px' }}>chaque année</div>
                        )}
                      </td>
                      <td>{jourFerie.libelle}</td>
                      <td>
                        <span className={`badge ${jourFerie.est_travail ? 'info' : 'secondary'}`}>
                          {jourFerie.est_travail ? 'Travaillé' : 'Chômé'}
                        </span>
                      </td>
                      <td>
                        {jourFerie.recurrent
                          ? <span className="badge approved">Récurrent</span>
                          : <span className="badge secondary">Ponctuel</span>}
                      </td>
                      <td>
                        <div className="d-flex gap-1">
                          <Button
                            variant="outline-secondary"
                            size="sm"
                            onClick={() => openDetailsModal(jourFerie)}
                          >
                            Detail
                          </Button>
                          {canManage && (
                            <Button
                              variant="outline-primary"
                              size="sm"
                              onClick={() => handleEdit(jourFerie)}
                            >
                              <FaEdit />
                            </Button>
                          )}
                          {canManage && (
                            <Button
                              variant="outline-danger"
                              size="sm"
                              onClick={() => handleDelete(jourFerie.id)}
                              disabled={deleteAction.isRunning}
                            >
                              <FaTrash />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          </>
        )}
      </div>

      {/* Modal d'édition/ajout */}
      <Modal show={showModal} onHide={() => setShowModal(false)} backdrop="static" keyboard={!saveAction.isRunning} centered>
        <Modal.Header closeButton={!saveAction.isRunning}>
          <Modal.Title>
            {editingJourFerie ? 'Modifier le jour férié' : 'Nouveau jour férié'}
          </Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleSubmit}>
          <Modal.Body>
            <Row>
              <Col xs={12} md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Date *</Form.Label>
                  <Form.Control
                    type="date"
                    value={formData.date}
                    onChange={(e) => setFormData(prev => ({ ...prev, date: e.target.value }))}
                    required
                    disabled={saveAction.isRunning}
                  />
                </Form.Group>
              </Col>
              <Col xs={12} md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Type</Form.Label>
                  <Form.Check
                    type="switch"
                    label="Jour travaillé"
                    checked={formData.est_travail}
                    onChange={(e) => setFormData(prev => ({ ...prev, est_travail: e.target.checked }))}
                    disabled={saveAction.isRunning}
                  />
                </Form.Group>
              </Col>
            </Row>
            <Form.Group className="mb-3">
              <Form.Check
                type="switch"
                label="Récurrent — s'applique chaque année (seuls le jour et le mois comptent)"
                checked={formData.recurrent}
                onChange={(e) => setFormData(prev => ({ ...prev, recurrent: e.target.checked }))}
                disabled={saveAction.isRunning}
              />
              {formData.recurrent && formData.date && (
                <div className="text-muted small mt-1">
                  Ce férié s'appliquera chaque année le{' '}
                  <strong>{formatDate(formData.date, { withYear: false, withWeekday: false })}</strong>.
                  L'année dans la date ci-dessus ne sera pas prise en compte.
                </div>
              )}
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Libellé *</Form.Label>
              <Form.Control
                type="text"
                value={formData.libelle}
                onChange={(e) => setFormData(prev => ({ ...prev, libelle: e.target.value }))}
                placeholder="Ex: Jour de l'An, Noël..."
                required
                disabled={saveAction.isRunning}
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer className="d-flex flex-column-reverse flex-sm-row gap-2">
            <Button variant="secondary" onClick={() => setShowModal(false)} disabled={saveAction.isRunning} className="w-100 w-sm-auto">
              Annuler
            </Button>
            <AsyncButton
              variant="primary"
              type="submit"
              action={saveAction}
              loadingText={editingJourFerie ? 'Modification...' : 'Création...'}
              className="w-100 w-sm-auto"
            >
              {editingJourFerie ? 'Modifier' : 'Créer'}
            </AsyncButton>
          </Modal.Footer>
        </Form>
      </Modal>

      <Modal show={showInfoModal} onHide={() => setShowInfoModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>Info jours fériés</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <ul className="mb-0">
            <li>Utilisez l'import API pour récupérer automatiquement les jours fériés officiels par pays et par année.</li>
            <li>Vous pouvez aussi ajouter ou modifier un jour manuellement via le bouton "Nouveau".</li>
            <li>Consultez le détail d'un jour pour voir son type et sa récurrence.</li>
          </ul>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowInfoModal(false)}>Fermer</Button>
        </Modal.Footer>
      </Modal>

      <Modal show={showDetailsModal} onHide={closeDetailsModal} centered>
        <Modal.Header closeButton>
          <Modal.Title>Détail jour férié</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {selectedJourFerieDetails && (
            <div className="d-grid gap-2 small">
              <div>
                <strong>Date :</strong>{' '}
                {formatJfDate(selectedJourFerieDetails)}
                {selectedJourFerieDetails.recurrent && (
                  <span className="ms-2 text-muted">(s'applique chaque année au même mois+jour)</span>
                )}
              </div>
              <div><strong>Libellé :</strong> {selectedJourFerieDetails.libelle}</div>
              <div>
                <strong>Type :</strong>{' '}
                <span className={`badge ${selectedJourFerieDetails.est_travail ? 'approved' : 'info'}`}>
                  {selectedJourFerieDetails.est_travail ? 'Travaillé' : 'Chômé'}
                </span>
              </div>
              <div>
                <strong>Récurrence :</strong>{' '}
                <span className={`badge ${selectedJourFerieDetails.recurrent ? 'approved' : 'secondary'}`}>
                  {selectedJourFerieDetails.recurrent ? 'Récurrent (chaque année)' : 'Ponctuel (une seule fois)'}
                </span>
              </div>
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={closeDetailsModal}>Fermer</Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
};

export default JoursFeriesPage;
