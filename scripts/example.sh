set -ex

bash scripts/build.sh
bash scripts/build-examples.sh

tsx examples/server/src/start.ts
