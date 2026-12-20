import { Should } from 'chai';
import credentials from '../credentials.js';
import supertest from 'supertest';

const should = new Should();
const url = 'http://localhost:4000';
const request = supertest(url);

describe('misc queries', () => {
  it('returns credentials.googleMapsApiKey', done => {
    request.post('/graphql')
      .auth(credentials.website.username, credentials.website.password)
      .send({ query: '{ credentials { googleMapsApiKey } }' })
      .expect(200)
      .end((err, res) => {
        if (err) return done(err);
        should.not.exist(res.body.errors);
        res.body.data.credentials.googleMapsApiKey.should.be.a('string');
        done();
      });
  });

  it('googleTranslate', async function() {
    this.timeout(10000);
    const res = await request
      .post('/graphql')
      .auth(credentials.website.username, credentials.website.password)
      .send({ query: '{ googleTranslate(value: "Hello", code: "es") }' })
      .expect(200);

    if (res.body.errors) {
      throw new Error(JSON.stringify(res.body.errors, null, 2));
    }
    res.body.data.googleTranslate.should.be.a('string').with.lengthOf.above(0);
  });
});
