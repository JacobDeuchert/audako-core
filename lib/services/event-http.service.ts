import { ApiContext } from '../api/api-context.js';

/** The event service's entered events. Failures surface as `ApiError`. */
export class EventHttpService {
  constructor(public readonly ctx: ApiContext) {}

  /**
   * Number of entered events the user may see that match a MongoDB style filter, e.g.
   * `{ EventId: { $in: definitionIds }, OutgoingOn: null }`. `GET {event}/EnteredEvent/count` (v4)
   * / `GET {event}/entered-events/count` (v5), same `$filter` and bare number response.
   */
  public async countEnteredEvents(filter: object): Promise<number> {
    const response = await this.ctx.request<number>(
      { name: 'enteredEventCount' },
      { params: { $filter: JSON.stringify(filter) } },
    );
    return response.data;
  }
}
