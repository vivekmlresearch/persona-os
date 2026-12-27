#!/bin/sh
cd "$(dirname "$0")" || exit
exec node backend/server.mjs
