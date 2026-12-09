import { describe, expect, it } from 'vitest';
import { EventHttpService } from '../../lib/services/event-http.service.js';
import { stubContext } from './api-context-stub.js';

const filter = { $and: [{ EventId: { $in: ['e1'] } }, { OutgoingOn: null }] };

describe('EventHttpService.countEnteredEvents', () => {
  it.each([
    ['4.12.0', 'https://host/api/event/EnteredEvent/count'],
    ['5.0.0', 'https://host/api/v1/event/entered-events/count'],
  ])('sends the filter as JSON $filter on %s', async (platformVersion, url) => {
    const { ctx, request } = stubContext(platformVersion);
    request.mockResolvedValue({ data: 3, headers: {} });

    const count = await new EventHttpService(ctx).countEnteredEvents(filter);

    expect(count).toBe(3);
    expect(request.mock.calls[0][0]).toMatchObject({
      method: 'GET',
      url: url,
      params: { $filter: JSON.stringify(filter) },
    });
  });
});
