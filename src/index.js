import cookieParser from 'cookie-parser';
import { createHandler } from 'graphql-http/lib/use/express';
import credentials from '../credentials.js';
import { dirname } from 'path';
import express from 'express';
import { fileURLToPath } from 'url';
import path from 'path';
import { resolvers } from './resolvers.js';
import { typeDefs } from './types.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
app.use(cookieParser());
app.use('/graphql', express.json());
const graphQLUrl = '/graphql';

function logResponseBody(req, res, next) {
  const oldWrite = res.write;
  const oldEnd = res.end;
  const chunks = [];
  const isGraphQL = req.originalUrl.toLowerCase() === graphQLUrl;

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

    const body = isGraphQL
      ? Buffer.concat(chunks).toString('utf8').slice(0, 2000)
      : '';

    const { query, variables, operationName } = req.body ?? {};

    console.log({
      time: new Date().toUTCString(),
      ua: req.headers['user-agent'],
      fromIP: req.headers['x-forwarded-for'] || req.socket?.remoteAddress,
      referer: req.headers.referer || '',
      method: req.method,
      originalUri: req.originalUrl,
      uri: req.url,
      operationName: operationName ?? '',
      variables: variables ?? null,
      responseStatus: res.statusCode,
      responseData: body,
    });

    const ANSI_GRAPHQL = '\x1b[38;5;183m'; // lavender (256-color)
    const ANSI_RESET = '\x1b[0m';
    if (isGraphQL && query) {
      console.log(`
--- GraphQL Query ---
${ANSI_GRAPHQL}${query}${ANSI_RESET}
----------------------`);
    }

    return oldEnd.apply(res, restArgs);
  };

  next();
}

app.use(logResponseBody);

app.use((req, res, next) => {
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
      maxAge: 1000*60*60*24*30, // 30 days
      sameSite: 'Lax',
    };
    res.cookie('authorization', authValue, options);

    return next();
  } catch (err) {
    console.error(err);
    return reject();
  }
});

// Have Node serve the files for our built React app
const buildDir = path.resolve(__dirname, '../build');

// 1. Built/hashed assets: cache aggressively for 1 year
app.use('/assets', express.static(path.join(buildDir, 'assets'), {
  maxAge: '1y',
  immutable: true,
}));

// 2. Everything else (index.html, favicon, manifest, etc.): revalidate via ETag
app.use(express.static(buildDir, {
  setHeaders: (res) => {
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

// All other GET requests not handled before will return our React app
app.get('*', (req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(buildDir, 'index.html'));
});

const port = process.env.PORT || 4000;

app.listen(port);
console.log('Running a GraphQL API server at http://localhost:' + port + graphQLUrl);
