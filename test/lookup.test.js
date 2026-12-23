import credentials from '../credentials.js';
import { expect } from 'chai';
import supertest from 'supertest';

const url = `http://localhost:4000`;
const request = supertest(url);

describe('lookups', () => {
  const lookups = [{
    plural: 'ethnicities',
    count: 3,
  },
  {
    plural: 'genders',
    count: 4,
  },
  {
    plural: 'incomeLevels',
    count: 5,
  },
  {
    plural: 'militaryStatuses',
    count: 4,
  },
  {
    plural: 'races',
    count: 9,
  },
  {
    plural: 'yesNos',
    count: 3,
  }];

  lookups.forEach( lookup => {
    it(`Returns all ${lookup.plural}`, done => {
      const query = `{ ${lookup.plural} { id value } }`;
      request.post('/graphql')
        .auth(credentials.website.username, credentials.website.password)
        .send({ query })
        .expect(200)
        .end((err, res) => {
        // res will contain array of all cities
          if (err) return done(err);
          expect(res.body.data).to.exist;
          expect(res.body.data[lookup.plural]).to.exist;
          expect(res.body.data[lookup.plural]).have.lengthOf(lookup.count);
          done();
        });
    });
  });
});
