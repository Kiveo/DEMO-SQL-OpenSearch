const { Client } = require('@opensearch-project/opensearch');

const opensearchClient = new Client({
  node: `http://${process.env.OPENSEARCH_HOST || 'localhost'}:${process.env.OPENSEARCH_PORT || 9200}`,
});

let isInitialized = false;
let syncInProgress = false;

const CHUNK_SIZE = 2000;
const BATCH_DELAY_MS = 50;
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;

async function createAirplanesIndex() {
  try {
    const exists = await opensearchClient.indices.exists({ index: 'airplanes' });
    if (!exists) {
      await opensearchClient.indices.create({
        index: 'airplanes',
        body: {
          mappings: {
            properties: {
              id: { type: 'integer' },
              manufacturer: { type: 'text', analyzer: 'standard' },
              model: { type: 'text', analyzer: 'standard' },
              year: { type: 'integer' },
              capacity: { type: 'integer' },
              registration: { type: 'keyword' },
              created_at: { type: 'date' },
              updated_at: { type: 'date' }
            }
          }
        }
      });
      console.log('OpenSearch index "airplanes" created');
      return true;
    }
    return false;
  } catch (error) {
    console.error('Error creating OpenSearch index:', error.message);
    return false;
  }
}

async function getOpenSearchCount() {
  try {
    const response = await opensearchClient.count({ index: 'airplanes' });
    return response.count || 0;
  } catch (error) {
    if (error.statusCode === 404) {
      return 0;
    }
    console.error('Error getting OpenSearch count:', error.message);
    return 0;
  }
}

async function bulkIndexAirplanesChunked(airplanes, startIndex = 0, retryCount = 0) {
  if (!airplanes || airplanes.length === 0) {
    return;
  }

  const endIndex = Math.min(startIndex + CHUNK_SIZE, airplanes.length);
  const chunk = airplanes.slice(startIndex, endIndex);

  try {
    const body = [];
    for (const airplane of chunk) {
      body.push({ index: { _index: 'airplanes', _id: airplane.id.toString() } });
      body.push(airplane);
    }

    const response = await opensearchClient.bulk({ 
      body,
      refresh: false
    });
    
    if (response.errors) {
      const erroredItems = response.items.filter(item => item.index && item.index.error);
      if (erroredItems.length > 0) {
        console.error(`Bulk index errors: ${erroredItems.length} out of ${chunk.length} failed in chunk ${startIndex}-${endIndex}`);
        erroredItems.slice(0, 3).forEach(item => {
          console.error(`  - ID ${item.index._id}: ${item.index.error?.reason || 'Unknown error'}`);
        });
      }
    }

    const processed = endIndex - startIndex;
    const total = airplanes.length;
    const progress = ((endIndex / total) * 100).toFixed(1);
    console.log(`Indexed ${endIndex}/${total} airplanes (${progress}%)`);

    if (endIndex < airplanes.length) {
      await new Promise(resolve => setTimeout(resolve, BATCH_DELAY_MS));
      return bulkIndexAirplanesChunked(airplanes, endIndex, 0);
    }

    return true;
  } catch (error) {
    if (retryCount < MAX_RETRIES) {
      const delay = RETRY_DELAY_MS * Math.pow(2, retryCount);
      console.error(`Error bulk indexing chunk ${startIndex}-${endIndex}, retrying (${retryCount + 1}/${MAX_RETRIES})...`);
      await new Promise(resolve => setTimeout(resolve, delay));
      return bulkIndexAirplanesChunked(airplanes, startIndex, retryCount + 1);
    }
    console.error(`Error bulk indexing chunk ${startIndex}-${endIndex} after ${MAX_RETRIES} retries:`, error.message);
    return false;
  }
}

async function syncAllAirplanesFromDB(db) {
  if (!db) {
    console.error('Cannot sync: Database not connected');
    return;
  }

  if (syncInProgress) {
    console.log('Sync already in progress, skipping...');
    return;
  }

  syncInProgress = true;

  (async () => {
    try {
      console.log('Starting OpenSearch initialization sync...');

      const indexWasEmpty = await createAirplanesIndex();
      const [mysqlCountResult] = await db.execute('SELECT COUNT(*) as count FROM airplanes');
      const mysqlCount = mysqlCountResult[0].count;
      const opensearchCount = await getOpenSearchCount();

      console.log(`MySQL records: ${mysqlCount}, OpenSearch records: ${opensearchCount}`);

      if (indexWasEmpty) {
        console.log('Index was empty, performing full sync...');
      } else if (mysqlCount !== opensearchCount) {
        console.log('Count mismatch detected, syncing all records...');
      } else {
        console.log('Syncing all records...');
      }

      let offset = 0;
      let hasMore = true;
      let totalProcessed = 0;

      while (hasMore) {
        const safeOffset = parseInt(offset, 10);
        const safeLimit = parseInt(CHUNK_SIZE, 10);
        const [airplanes] = await db.execute(
          `SELECT * FROM airplanes ORDER BY id LIMIT ${safeLimit} OFFSET ${safeOffset}`
        );

        if (airplanes.length === 0) {
          hasMore = false;
          break;
        }

        await bulkIndexAirplanesChunked(airplanes);
        totalProcessed += airplanes.length;
        offset += CHUNK_SIZE;
        
        if (airplanes.length < CHUNK_SIZE) {
          hasMore = false;
        }
      }

      const newOpensearchCount = await getOpenSearchCount();
      console.log(`Sync complete. Processed ${totalProcessed} records. OpenSearch now has ${newOpensearchCount} records`);

      isInitialized = true;
    } catch (error) {
      console.error('Error during OpenSearch sync:', error.message);
    } finally {
      syncInProgress = false;
    }
  })();

  console.log('API ready - sync running in background');
}

async function indexAirplane(airplane, retries = MAX_RETRIES) {
  try {
    await opensearchClient.index({
      index: 'airplanes',
      id: airplane.id.toString(),
      body: airplane,
      refresh: false
    });
  } catch (error) {
    if (retries > 0 && error.statusCode >= 500) {
      await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS));
      return indexAirplane(airplane, retries - 1);
    }
    console.error(`Error indexing airplane ID ${airplane.id}:`, error.message);
  }
}

async function updateAirplaneInIndex(airplane) {
  return indexAirplane(airplane);
}

async function deleteAirplaneFromIndex(id, retries = MAX_RETRIES) {
  try {
    await opensearchClient.delete({
      index: 'airplanes',
      id: id.toString(),
      refresh: false
    });
  } catch (error) {
    if (error.statusCode === 404) {
      return;
    }
    if (retries > 0 && error.statusCode >= 500) {
      await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS));
      return deleteAirplaneFromIndex(id, retries - 1);
    }
    console.error(`Error deleting airplane ID ${id} from index:`, error.message);
  }
}

async function searchAirplanes(query) {
  try {
    const response = await opensearchClient.search({
      index: 'airplanes',
      body: {
        query: {
          multi_match: {
            query: query,
            fields: ['manufacturer', 'model', 'registration'],
            type: 'best_fields',
            fuzziness: 'AUTO'
          }
        }
      }
    });
    const hits = response.body?.hits || response.hits;
    return hits?.hits?.map(hit => hit._source) || [];
  } catch (error) {
    console.error('Error searching airplanes:', error.message);
    return [];
  }
}

module.exports = {
  syncAllAirplanesFromDB,
  indexAirplane,
  updateAirplaneInIndex,
  deleteAirplaneFromIndex,
  searchAirplanes,
  isInitialized: () => isInitialized,
  isSyncInProgress: () => syncInProgress
};

