# Moved

The canonical scenario schema now lives at **[`../docs/SCENARIO-SCHEMA.md`](../docs/SCENARIO-SCHEMA.md)**.

It has been updated for the current app: the shape is unchanged, but the validation rules now
describe `lib/normalize.ts` (the server-side sanitizer that runs on everything Claude returns)
rather than the old hand-edited `cowork-data.js` bridge file.

This whole `cowork/` folder is safe to delete.
