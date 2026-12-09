# QuadPulse frontend

React and Vite campus events UI. All data requests go to `https://demo2-8yu4.onrender.com`.

## Run locally

```sh
npm install
npm run dev
```

## Deploy to Render

Create a Blueprint from `frontend/render.yaml`. The static site builds with `npm install && npm run build` and publishes `dist`.

## API behavior

- `GET /api/events` loads the event board.
- `GET /api/events/:id` loads an event’s details.
- `POST /api/registrations` registers the entered `user_id` for an event.
- `GET /api/me/registrations?user_id=...` loads that ID’s registrations.
- `GET /api/events/:id/registrations` loads the public attendee list.

There is no login or account lookup endpoint in this API. Enter a valid existing database user UUID in the top bar; it is saved in this browser’s local storage.
