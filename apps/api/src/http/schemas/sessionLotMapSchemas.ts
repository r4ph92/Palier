const geoPositionSchema = {
  type: 'object',
  required: ['latitude', 'longitude'],
  additionalProperties: false,
  properties: { latitude: { type: 'number' }, longitude: { type: 'number' } },
} as const;

const mapSpotSchema = {
  type: 'object',
  required: ['number', 'aisleCode', 'corners', 'isFree'],
  additionalProperties: false,
  properties: {
    number: { type: 'string' },
    aisleCode: { type: 'string' },
    corners: { type: 'array', items: geoPositionSchema },
    isFree: { type: 'boolean' },
  },
} as const;

const driveNetworkSchema = {
  type: 'object',
  required: ['points', 'segments', 'entrancePoint'],
  additionalProperties: false,
  properties: {
    points: { type: 'array', items: geoPositionSchema },
    segments: { type: 'array', items: { type: 'array', items: { type: 'integer' } } },
    entrancePoint: { type: 'integer' },
  },
} as const;

// The GPS map of an outdoor level in the driver's session (decision 064).
export const sessionLotMapSchema = {
  type: 'object',
  required: ['spots', 'lanes'],
  additionalProperties: false,
  properties: { spots: { type: 'array', items: mapSpotSchema }, lanes: driveNetworkSchema },
} as const;
