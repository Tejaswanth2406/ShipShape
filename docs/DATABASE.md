# Database

MongoDB is the primary data store. The initial collections are:

- `users`
- `services`
- `releases`
- `incidents`
- `activities`
- `refreshTokens` when refresh-token sessions are implemented

MongoDB references are used for independently managed entities. Checklist items are embedded in release documents because they belong to the release.
