"use strict";
/* ONE Vercel Serverless Function for the whole API (Hobby plan limit: 12).
   Every /api/* URL routes through lib/router.js to the existing handlers. */
module.exports = require("../lib/router").handler;
