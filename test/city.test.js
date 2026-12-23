import credentials from '../credentials.js';
import { expect } from 'chai';
import supertest from 'supertest';

const url = `http://localhost:4000`;
const request = supertest(url);

describe('city', () => {
  it('Returns all cities', done => {
    request.post('/graphql')
      .auth(credentials.website.username, credentials.website.password)
      .send({ query: '{ cities { id name break_out in_king_county } }' })
      .expect(200)
      .end((err, res) => {
      // res will contain array of all cities
        if (err) return done(err);
        expect(res.body.data).to.exist;
        expect(res.body.data.cities).to.exist;
        // assume there are a 91 cities in the database
        expect(res.body.data.cities).have.lengthOf(91);
        done();
      });
  });
});
