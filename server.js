'use strict';

const express = require('express');
const compression = require('compression');
const path = require('path');
const https = require('https');
const http = require('http');
const fs = require('fs');
const config = require('config');
const { expressCspHeader, INLINE, NONE, SELF } = require('express-csp-header');

const ALLOWED_ENVS = new Set(['development', 'test', 'production']);
const FORBIDDEN_MERGE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

// ── Regenerate frontend config.json at startup (like the old prebuildDist.js) ──
// This ensures Heroku dyno restarts always use the latest env vars.
(function generateFrontendConfig() {
  const CONFIG_DIR = path.join(__dirname, 'src', 'assets', 'config');
  const DIST_CONFIG = path.join(__dirname, 'dist', 'citizenos-fe-next', 'browser', 'assets', 'config', 'config.json');

  function loadJson(p) {
    try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return {}; }
  }
  function deepMerge(target, source) {
    for (const key of Object.keys(source)) {
      if (FORBIDDEN_MERGE_KEYS.has(key)) continue;
      if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
        if (!Object.prototype.hasOwnProperty.call(target, key) || typeof target[key] !== 'object' || target[key] === null) {
          target[key] = {};
        }
        deepMerge(target[key], source[key]);
      } else {
        target[key] = source[key];
      }
    }
    return target;
  }
  function applyEnvVars(cfg, mappings) {
    for (const [key, value] of Object.entries(mappings)) {
      if (FORBIDDEN_MERGE_KEYS.has(key)) continue;
      if (typeof value === 'string') {
        if (process.env[value] !== undefined) cfg[key] = process.env[value];
      } else if (value && typeof value === 'object') {
        if (value.__name) {
          if (process.env[value.__name] !== undefined) {
            const raw = process.env[value.__name];
            try { cfg[key] = value.__format === 'json' ? JSON.parse(raw) : raw; } catch { cfg[key] = raw; }
          }
        } else {
          if (!cfg[key] || typeof cfg[key] !== 'object') cfg[key] = {};
          applyEnvVars(cfg[key], value);
        }
      }
    }
  }

  const rawEnv = process.env.NODE_ENV || 'production';
  const NODE_ENV = ALLOWED_ENVS.has(rawEnv) ? rawEnv : 'production';
  const cfg = loadJson(path.join(CONFIG_DIR, 'default.json'));
  deepMerge(cfg, loadJson(path.join(CONFIG_DIR, `${NODE_ENV}.json`)));
  applyEnvVars(cfg, loadJson(path.join(CONFIG_DIR, 'custom-environment-variables.json')));

  try {
    fs.mkdirSync(path.dirname(DIST_CONFIG), { recursive: true });
    fs.writeFileSync(DIST_CONFIG, JSON.stringify(cfg, null, 2));
    console.log('Frontend config generated. api.baseUrl =', cfg.api && cfg.api.baseUrl);
  } catch (err) {
    console.error('Failed to write frontend config:', err);
  }
})();

const app = express();
app.disable('x-powered-by');
app.use(compression());

// Global security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'interest-cohort=()');
  if (app.get('env') === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// Content Security Policy setup
const cspConfig = config.has('csp') ? config.get('csp') : null;
if (cspConfig) {
  const cspOptions = JSON.parse(JSON.stringify(cspConfig));
  if (cspOptions.directives) {
    const rawDirectives =
      typeof cspOptions.directives === 'string'
        ? JSON.parse(cspOptions.directives)
        : cspOptions.directives;
    cspOptions.directives = {};
    Object.keys(rawDirectives).forEach(function (key) {
      cspOptions.directives[key] = rawDirectives[key].map(function (value) {
        if (value === 'none' || value === "'none'") return NONE;
        if (value === 'self' || value === "'self'") return SELF;
        if (value === 'inline' || value === 'unsafe-inline' || value === "'unsafe-inline'") return INLINE;
        return value;
      });
    });
  }

  app.use(expressCspHeader(cspOptions));
}

// Browser Detect (block older IE versions)
const browserDetect = (req, res, next) => {
  const ua = req.headers['user-agent'] || '';

  if (ua.indexOf('MSIE ') > 0 || ua.indexOf('Trident/') > 0) {
    return res.status(400).send('Your browser is not supported. Please upgrade to a modern browser.');
  }
  next();
};

app.use(browserDetect);

// Serve static files from the Angular build directory with proper cache policy
const DIST_FOLDER = path.join(__dirname, 'dist', 'citizenos-fe-next', 'browser');
const HASHED_ASSET_RE = /(?:^|\/)(?:main|styles|chunk|polyfills)-[A-Za-z0-9_-]{8,}\.(?:js|css)$|\.[a-f0-9]{8,}\.(?:js|css|woff2?|png|jpe?g|svg|webp)$/i;
app.use(
  express.static(DIST_FOLDER, {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('index.html') || filePath.endsWith(`${path.sep}config.json`)) {
        res.setHeader('Cache-Control', 'no-cache');
      } else if (HASHED_ASSET_RE.test(filePath)) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      }
    },
  })
);

// Route all other requests to index.html for Angular routing
app.get('/{*path}', (req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(DIST_FOLDER, 'index.html'));
});

// HTTP server — Heroku sets PORT automatically; locally defaults to 3000
const host = process.env.HOST || null;
const portHttp = process.env.PORT || 3000;

http.createServer(app).listen(portHttp, host, function (err) {
  if (err) {
    console.log('Failed to start HTTP server on port ' + portHttp, err);
    return;
  }
  console.log('HTTP server listening on port ' + portHttp);
});

// HTTPS server — development only, on port 3001
if (app.get('env') === 'development') {
  const portHttps = process.env.PORT_SSL || 3001;
  const options = {
    key: fs.readFileSync('./config/certs/dev.citizenos.com.key'),
    cert: fs.readFileSync('./config/certs/dev.citizenos.com.crt')
  };

  https.createServer(options, app).listen(portHttps, host, function (err) {
    if (err) {
      console.log('Failed to start HTTPS server on port ' + portHttps, err);
      return;
    }
    console.log('HTTPS server listening on port ' + portHttps);
  });
}
