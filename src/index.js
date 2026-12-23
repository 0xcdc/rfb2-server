import cookieParser from 'cookie-parser';
import { createHandler } from 'graphql-http/lib/use/express';
import credentials from '../credentials.js';
import { dirname } from 'path';
import express from 'express';
import { fileURLToPath } from 'url';
import { inspect } from 'util';
import path from 'path';
import { resolvers } from './resolvers.js';
import { typeDefs } from './types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const graphQLUrl = '/graphql';
const ANSI_GRAPHQL = '\x1b[38;5;183m'; // lavender (256-color)
const ANSI_RESET = '\x1b[0m';
const MAX_RESPONSE_LOG_CHARS = 2000;

function isGraphQLRequest(req) {
  return req.originalUrl.toLowerCase().startsWith(graphQLUrl);
}

function logRequest(req, res, next) {
  const isGraphQL = isGraphQLRequest(req);
  const payload = {
    time: new Date().toUTCString(),
    ua: req.headers['user-agent'],
    fromIP: req.headers['x-forwarded-for'] || req.socket?.remoteAddress,
    referer: req.headers.referer || '',
    method: req.method,
    originalUri: req.originalUrl,
    uri: req.url,
  };

  if (isGraphQL) {
    payload.operationName = req.body?.operationName ?? '';
    payload.variables = req.body?.variables ?? null;
  }

  console.log(payload);
  next();
}

function logGraphQLRequest(req, res, next) {
  if (req.method === 'POST' && isGraphQLRequest(req) && req.body?.query) {
    console.log(`
--- GraphQL Query ---
${ANSI_GRAPHQL}${req.body.query}${ANSI_RESET}
----------------------`);
  }

  next();
}

function parseGraphQLResponse(rawBody) {
  const trimmed = rawBody.trim();
  if (!trimmed) return null;

  try {
    return JSON.parse(trimmed);
  } catch {
    return trimmed;
  }
}

function logResponseBody(req, res, next) {
  const oldWrite = res.write;
  const oldEnd = res.end;
  const chunks = [];
  const isGraphQL = isGraphQLRequest(req);

  res.write = (...restArgs) => {
    if (isGraphQL && restArgs[0] != null) {
      chunks.push(Buffer.isBuffer(restArgs[0]) ? restArgs[0] : Buffer.from(restArgs[0]));
    }
    return oldWrite.apply(res, restArgs);
  };

  res.end = (...restArgs) => {
    if (isGraphQL && restArgs[0] != null) {
      chunks.push(Buffer.isBuffer(restArgs[0]) ? restArgs[0] : Buffer.from(restArgs[0]));
    }

    const responseLog = {
      time: new Date().toUTCString(),
      method: req.method,
      originalUri: req.originalUrl,
      uri: req.url,
      responseStatus: res.statusCode,
    };

    if (isGraphQL) {
      responseLog.operationName = req.body?.operationName ?? '';
    }

    console.log(responseLog);

    if (isGraphQL) {
      const rawBody = Buffer.concat(chunks).toString('utf8');
      const parsedResponse = parseGraphQLResponse(rawBody);
      if (parsedResponse != null) {
        const inspected = typeof parsedResponse === 'string' ?
          parsedResponse :
          inspect(parsedResponse, { depth: null, colors: true, compact: false });
        const toLog = inspected.slice(0, MAX_RESPONSE_LOG_CHARS);
        console.log(`
${ANSI_GRAPHQL}--- GraphQL Response ---${ANSI_RESET}
${toLog}
${ANSI_GRAPHQL}-------------------------${ANSI_RESET}`);
      }
    }
    return oldEnd.apply(res, restArgs);
  };

  next();
}

function requireBasicAuth(req, res, next) {
  const { username: validUser, password: validPass } = credentials.website;
  const reject = () => {
    res.setHeader('www-authenticate', 'Basic');
    res.sendStatus(401);
  };

  if (!validUser || !validPass) {
    console.error('CRITICAL: Website credentials not configured.');
    return res.status(500).send('Server Configuration Error');
  }

  const authValue = req.headers.authorization || req.cookies.authorization;

  if (!authValue || !authValue.startsWith('Basic ')) {
    return reject();
  }

  try {
    const [, base64Credentials] = authValue.split(' ');
    const [username, password] = Buffer.from(base64Credentials, 'base64').toString().split(':');
    const validCredentials = (username === validUser && password === validPass);
    if (!validCredentials) {
      return reject();
    }

    const options = {
      secure: true,
      httpOnly: true,
      maxAge: 1000 * 60 * 60 * 24 * 30, // 30 days
      sameSite: 'Lax',
    };
    res.cookie('authorization', authValue, options);

    return next();
  } catch (err) {
    console.error(err);
    return reject();
  }
}

const app = express();
const buildDir = path.resolve(__dirname, '../build');

// 1. Cookies, response wrapping, and GraphQL body/query logging
app.use(cookieParser());
app.use(logResponseBody);
app.use(graphQLUrl, express.json(), logGraphQLRequest);

// 2. Request logging & auth gate
app.use(logRequest);
app.use(requireBasicAuth);

// 3. Static assets & GraphQL endpoint
app.use('/assets', express.static(path.join(buildDir, 'assets'), {
  maxAge: '1y',
  immutable: true,
}));
app.use(express.static(buildDir, {
  setHeaders: res => {
    res.setHeader('Cache-Control', 'no-cache');
  },
}));

app.use(graphQLUrl, createHandler({
  schema: typeDefs,
  rootValue: resolvers,
}));

app.get('/graphiql', (req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.resolve(__dirname, 'graphiql.html'));
});

// 4. SPA fallback (must stay last)
app.get('*', (req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(buildDir, 'index.html'));
});

const port = process.env.PORT || 4000;

app.listen(port);
console.log('Running a GraphQL API server at http://localhost:' + port + graphQLUrl);
