# Modules

One folder per feature. A usual split is `routes.ts` (HTTP), `service.ts`
(logic, Prisma calls) and a test file, but organise it however is clearest for
the feature.

Enums such as `BookingStatus` come from the Prisma client, so there is nothing
to keep in sync by hand:

```ts
import { BookingStatus } from "../../generated/prisma/index.js";
```

Validate request bodies with Zod inside the module that receives them.
