const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
require('dotenv').config();

const opensearchService = require('./opensearch-service');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

const dbPool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER || 'planes_user',
  password: process.env.DB_PASSWORD || 'planes_password',
  database: process.env.DB_NAME || 'planes_db',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0
});

(async () => {
  try {
    const testConn = await dbPool.getConnection();
    testConn.release();
    console.log('MySQL connection pool initialized');
    
    opensearchService.syncAllAirplanesFromDB(dbPool);
  } catch (error) {
    console.error('Database connection error:', error);
  }
})();

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'planes-api' });
});

app.get('/api/airplanes', async (req, res) => {
  try {
    const [rows] = await dbPool.execute('SELECT * FROM airplanes ORDER BY id');
    res.json(rows);
  } catch (error) {
    console.error('Error fetching airplanes:', error);
    res.status(500).json({ error: 'Failed to fetch airplanes' });
  }
});

app.get('/api/airplanes/search', async (req, res) => {
  try {
    const query = req.query.q;
    if (!query) {
      return res.status(400).json({ error: 'Query parameter "q" is required' });
    }
    const results = await opensearchService.searchAirplanes(query);
    res.json(results);
  } catch (error) {
    console.error('Error searching airplanes:', error);
    res.status(500).json({ error: 'Failed to search airplanes' });
  }
});

app.get('/api/airplanes/:id', async (req, res) => {
  try {
    const [rows] = await dbPool.execute('SELECT * FROM airplanes WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Airplane not found' });
    }
    res.json(rows[0]);
  } catch (error) {
    console.error('Error fetching airplane:', error);
    res.status(500).json({ error: 'Failed to fetch airplane' });
  }
});

app.post('/api/airplanes', async (req, res) => {
  try {
    const { manufacturer, model, year, capacity, registration } = req.body;
    
    const [result] = await dbPool.execute(
      'INSERT INTO airplanes (manufacturer, model, year, capacity, registration) VALUES (?, ?, ?, ?, ?)',
      [manufacturer, model, year, capacity, registration]
    );
    
    const [newRows] = await dbPool.execute('SELECT * FROM airplanes WHERE id = ?', [result.insertId]);
    const newAirplane = newRows[0];
    
    opensearchService.indexAirplane(newAirplane).catch(err => {
      console.error('Failed to index airplane in OpenSearch:', err.message);
    });
    
    res.status(201).json(newAirplane);
  } catch (error) {
    console.error('Error creating airplane:', error);
    res.status(500).json({ error: 'Failed to create airplane' });
  }
});

app.put('/api/airplanes/:id', async (req, res) => {
  try {
    const { manufacturer, model, year, capacity, registration } = req.body;
    const [result] = await dbPool.execute(
      'UPDATE airplanes SET manufacturer = ?, model = ?, year = ?, capacity = ?, registration = ? WHERE id = ?',
      [manufacturer, model, year, capacity, registration, req.params.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Airplane not found' });
    }
    
    const [updatedRows] = await dbPool.execute('SELECT * FROM airplanes WHERE id = ?', [req.params.id]);
    const updatedAirplane = updatedRows[0];
    
    opensearchService.updateAirplaneInIndex(updatedAirplane).catch(err => {
      console.error('Failed to update airplane in OpenSearch:', err.message);
    });
    
    res.json(updatedAirplane);
  } catch (error) {
    console.error('Error updating airplane:', error);
    res.status(500).json({ error: 'Failed to update airplane' });
  }
});

app.delete('/api/airplanes/:id', async (req, res) => {
  try {
    const [result] = await dbPool.execute('DELETE FROM airplanes WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Airplane not found' });
    }
    
    opensearchService.deleteAirplaneFromIndex(req.params.id).catch(err => {
      console.error('Failed to delete airplane from OpenSearch:', err.message);
    });
    
    res.json({ message: 'Airplane deleted successfully' });
  } catch (error) {
    console.error('Error deleting airplane:', error);
    res.status(500).json({ error: 'Failed to delete airplane' });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Planes API server running on port ${PORT}`);
});

