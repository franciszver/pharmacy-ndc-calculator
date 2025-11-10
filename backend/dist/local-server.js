import { createServer } from 'http';
import { parse } from 'url';
import { handler as calculateHandler } from './handlers/calculate.js';
import { handler as normalizeHandler } from './handlers/normalize.js';
import { handler as getNDCsHandler } from './handlers/get-ndcs.js';
import { handler as authHandler } from './handlers/auth.js';
const PORT = process.env.PORT || 3000;
// Load environment variables from .env file
import { config } from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
// Get the directory of the current file, then go up to project root
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = join(__dirname, '../..');
// Load .env from project root
config({ path: join(projectRoot, '.env') });
console.log('Environment variables loaded from:', join(projectRoot, '.env'));
console.log('OPENROUTER_API_KEY configured:', !!process.env.OPENROUTER_API_KEY && process.env.OPENROUTER_API_KEY !== 'your_openrouter_api_key_here');
const server = createServer(async (req, res) => {
    // CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    // Handle CORS preflight
    if (req.method === 'OPTIONS') {
        res.writeHead(200);
        res.end();
        return;
    }
    const parsedUrl = parse(req.url || '', true);
    const path = parsedUrl.pathname || '';
    // Convert Node.js request to Lambda event format
    let body = '';
    req.on('data', (chunk) => {
        body += chunk.toString();
    });
    req.on('end', async () => {
        const event = {
            httpMethod: req.method || 'GET',
            path,
            headers: req.headers,
            body: body || undefined,
            queryStringParameters: parsedUrl.query || undefined
        };
        try {
            let response;
            // Auth endpoints (no auth required)
            if (path === '/api/login' || path === '/login' || path === '/api/logout' || path === '/logout') {
                response = await authHandler(event);
            }
            // Protected endpoints (auth checked inside handlers)
            else if (path === '/api/calculate' || path === '/calculate') {
                if (process.env.USE_SIMPLE_CALCULATE === 'true') {
                    const { handler: simpleHandler } = await import('./handlers/calculate-simple.js');
                    response = await simpleHandler(event);
                }
                else {
                    response = await calculateHandler(event);
                }
            }
            else if (path === '/api/normalize' || path === '/normalize') {
                response = await normalizeHandler(event);
            }
            else if (path === '/api/ndcs' || path === '/ndcs') {
                response = await getNDCsHandler(event);
            }
            else {
                res.writeHead(404, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: 'Not found' }));
                return;
            }
            res.writeHead(response.statusCode, response.headers);
            res.end(response.body);
        }
        catch (error) {
            console.error('Server error:', error);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                error: error instanceof Error ? error.message : 'Internal server error'
            }));
        }
    });
});
server.listen(PORT, () => {
    console.log(`Local development server running on http://localhost:${PORT}`);
    console.log('Endpoints:');
    console.log(`  POST http://localhost:${PORT}/api/calculate`);
    console.log(`  POST http://localhost:${PORT}/api/normalize`);
    console.log(`  GET  http://localhost:${PORT}/api/ndcs`);
});
//# sourceMappingURL=local-server.js.map