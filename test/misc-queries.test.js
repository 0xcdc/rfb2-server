import { expect } from 'chai';
import credentials from '../credentials.js';
import supertest from 'supertest';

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
        expect(res.body.errors).to.not.exist;
        expect(res.body.data.credentials.googleMapsApiKey).be.a('string');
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
    expect(res.body.data.googleTranslate).be.a('string').with.lengthOf.above(0);
  });
});
