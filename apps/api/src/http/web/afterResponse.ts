import type { FastifyRequest } from 'fastify';

type Task = () => Promise<void>;

// Work that runs once the answer has left: a provider's delay or failure never holds the page, and the answer says nothing of it.
// The route registers run as its onResponse hook; each task must not throw.
export class AfterResponse {
  readonly #tasks = new WeakMap<FastifyRequest, Task>();

  schedule(request: FastifyRequest, task: Task): void {
    this.#tasks.set(request, task);
  }

  readonly run = async (request: FastifyRequest): Promise<void> => this.#tasks.get(request)?.();
}
