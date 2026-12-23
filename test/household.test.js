import credentials from '../credentials.js';
import { expect } from 'chai';
import supertest from 'supertest';

const url = `http://localhost:4000`;
const request = supertest(url);

describe('household', () => {
  it('Returns all households', done => {
    request.post('/graphql')
      .auth(credentials.website.username, credentials.website.password)
      .send({ query: `{
      households(ids:[100,101]) {
        id
        note
      }
    }` })
      .expect(200)
      .end((err, res) => {
      // res will contain array of all households
        if (err) return done(err);
        expect(res.body.data).to.exist;
        expect(res.body.data.households).to.exist;
        // assume there are households in the database
        expect(res.body.data.households).have.lengthOf(2);
        done();
      });
  });

  const props = [
    'id',
    'address1',
    'address2',
    'cityId',
    'zip',
    'incomeLevelId',
    'note',
  ];

  it('Returns household  with id = 2', done => {
    const query = `{household(id: 2) {
         id
         address1
         address2
         cityId
         zip
         incomeLevelId
         note
         clients {
           id
           name
           genderId
           disabled
           refugeeImmigrantStatus
           ethnicityId
           raceId
           speaksEnglish
           militaryStatusId
           birthYear
         }
       }}`;
    request.post('/graphql')
      .auth(credentials.website.username, credentials.website.password)
      .send({ query })
      .expect(200)
      .end((err, res) => {
      // res will contain array with one user
        if (err) return done(err);
        expect(res.body.data).to.exist;
        expect(res.body.data.household ).to.exist;
        props.forEach(prop => expect(res.body.data.household).have.property(prop));
        expect(res.body.data.household.clients).to.exist;
        expect(res.body.data.household.clients).have.length.above(0);
        done();
      });
  });

  it('non existant household ', done => {
    request.post('/graphql')
      .auth(credentials.website.username, credentials.website.password)
      .send({ query: '{ household (id: -100) { id note } }' })
      .expect(200)
      .end((err, res) => {
        if ( err ) return done(err);
        expect(res.body.data).to.exist;
        expect(res.body.data.household ).to.not.exist;
        done();
      });
  });

  it('Returns household with nested city, location, and lastVisit', done => {
    const query = `{
      household(id: 2) {
        id
        lastVisit
        location { lat lng }
        city { id name break_out in_king_county }
      }
    }`;
    request.post('/graphql')
      .auth(credentials.website.username, credentials.website.password)
      .send({ query })
      .expect(200)
      .end((err, res) => {
        if (err) return done(err);
        expect(res.body.errors).to.not.exist;
        expect(res.body.data.household).to.exist;
        expect(res.body.data.household.city).have.property('name');
        done();
      });
  });

  it('Returns historicalHouseholds', done => {
    request.post('/graphql')
      .auth(credentials.website.username, credentials.website.password)
      .send({ query: '{ historicalHouseholds { id startDate endDate } }' })
      .expect(200)
      .end((err, res) => {
        if (err) return done(err);
        expect(res.body.errors).to.not.exist;
        expect(res.body.data.historicalHouseholds).be.an('array');
        done();
      });
  });
});
