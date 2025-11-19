import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:3001';

function App() {
  const [airplanes, setAirplanes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [formData, setFormData] = useState({
    manufacturer: '',
    model: '',
    year: '',
    capacity: '',
    registration: ''
  });
  const [editingId, setEditingId] = useState(null);

  useEffect(() => {
    fetchAirplanes();
  }, []);

  const fetchAirplanes = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_URL}/api/airplanes`);
      setAirplanes(response.data);
      setError(null);
    } catch (err) {
      setError('Failed to fetch airplanes. Make sure the API is running.');
      console.error('Error fetching airplanes:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        year: parseInt(formData.year, 10),
        capacity: parseInt(formData.capacity, 10)
      };
      
      if (editingId) {
        await axios.put(`${API_URL}/api/airplanes/${editingId}`, payload);
      } else {
        await axios.post(`${API_URL}/api/airplanes`, payload);
      }
      setFormData({ manufacturer: '', model: '', year: '', capacity: '', registration: '' });
      setEditingId(null);
      fetchAirplanes();
    } catch (err) {
      setError('Failed to save airplane');
      console.error('Error saving airplane:', err);
    }
  };

  const handleEdit = (airplane) => {
    setFormData({
      manufacturer: airplane.manufacturer,
      model: airplane.model,
      year: String(airplane.year),
      capacity: String(airplane.capacity),
      registration: airplane.registration
    });
    setEditingId(airplane.id);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this airplane?')) {
      try {
        await axios.delete(`${API_URL}/api/airplanes/${id}`);
        fetchAirplanes();
      } catch (err) {
        setError('Failed to delete airplane');
        console.error('Error deleting airplane:', err);
      }
    }
  };

  const handleCancel = () => {
    setFormData({ manufacturer: '', model: '', year: '', capacity: '', registration: '' });
    setEditingId(null);
  };

  return (
    <div className="App">
      <header className="App-header">
        <h1>Airplanes Management</h1>
        <p>Manage your airplane fleet</p>
      </header>

      <main className="App-main">
        <div className="container">
          <section className="form-section">
            <h2>{editingId ? 'Edit Airplane' : 'Add New Airplane'}</h2>
            <form onSubmit={handleSubmit} className="airplane-form">
              <div className="form-group">
                <label>Manufacturer:</label>
                <input
                  type="text"
                  value={formData.manufacturer}
                  onChange={(e) => setFormData({ ...formData, manufacturer: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Model:</label>
                <input
                  type="text"
                  value={formData.model}
                  onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Year:</label>
                <input
                  type="number"
                  value={formData.year}
                  onChange={(e) => setFormData({ ...formData, year: e.target.value })}
                  required
                  min="1900"
                  max="2030"
                />
              </div>
              <div className="form-group">
                <label>Capacity:</label>
                <input
                  type="number"
                  value={formData.capacity}
                  onChange={(e) => setFormData({ ...formData, capacity: e.target.value })}
                  required
                  min="1"
                />
              </div>
              <div className="form-group">
                <label>Registration:</label>
                <input
                  type="text"
                  value={formData.registration}
                  onChange={(e) => setFormData({ ...formData, registration: e.target.value })}
                  required
                />
              </div>
              <div className="form-actions">
                <button type="submit">{editingId ? 'Update' : 'Add'} Airplane</button>
                {editingId && (
                  <button type="button" onClick={handleCancel}>Cancel</button>
                )}
              </div>
            </form>
          </section>

          <section className="airplanes-section">
            <h2>Airplanes ({airplanes.length})</h2>
            {error && <div className="error-message">{error}</div>}
            {loading ? (
              <div className="loading">Loading airplanes...</div>
            ) : airplanes.length === 0 ? (
              <div className="no-data">No airplanes found. Add one above!</div>
            ) : (
              <div className="airplanes-grid">
                {airplanes.map((airplane) => (
                  <div key={airplane.id} className="airplane-card">
                    <div className="airplane-header">
                      <h3>{airplane.manufacturer} {airplane.model}</h3>
                      <span className="registration">{airplane.registration}</span>
                    </div>
                    <div className="airplane-details">
                      <div className="detail-item">
                        <span className="label">Year:</span>
                        <span className="value">{airplane.year}</span>
                      </div>
                      <div className="detail-item">
                        <span className="label">Capacity:</span>
                        <span className="value">{airplane.capacity} passengers</span>
                      </div>
                    </div>
                    <div className="airplane-actions">
                      <button onClick={() => handleEdit(airplane)} className="edit-btn">
                        Edit
                      </button>
                      <button onClick={() => handleDelete(airplane.id)} className="delete-btn">
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

export default App;

