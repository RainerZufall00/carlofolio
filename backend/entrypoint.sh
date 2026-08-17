#!/bin/bash
set -e

# Since the /app/data directory is a mounted volume, its permissions 
# might be set to root from previous deployments. 
# We run this entrypoint as root to fix the permissions, 
# then drop privileges to appuser using gosu.
chown -R appuser:appgroup /app/data

# Execute the main container command as appuser
exec gosu appuser "$@"
