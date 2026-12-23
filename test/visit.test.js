import credentials from '../credentials.js';
import { expect } from 'chai';
import supertest from 'supertest';

const url = `http://localhost:4000`;
const request = supertest(url);

describe('visit', () => {
  it('visits for household', done => {
    request.post('/graphql')
      .auth(credentials.website.username, credentials.website.password)
      .send({ query: `{
      visitsForHousehold(householdId: 2) {
        id householdId date
      }
    }` })
      .expect(200)
      .end((err, res) => {
      // res will contain array of all clients
        if (err) return done(err);
        expect(res.body.data).to.exist;
        expect(res.body.data.visitsForHousehold).to.exist;
        // assume there are clients in the database
        expect(res.body.data.visitsForHousehold).have.lengthOf.above(0);
        expect(res.body.data.visitsForHousehold[0]).have.property('householdId');
        expect(res.body.data.visitsForHousehold[0]).have.property('date');
        expect(res.body.data.visitsForHousehold[0]).have.property('id');
        done();
      });
  });


  it('visitsForYear', done => {
    const year = new Date().getFullYear();
    request.post('/graphql')
      .auth(credentials.website.username, credentials.website.password)
      .send({ query: `{
      visitsForYear(year:${year}) {
        date
        householdId
        id
      }
    }` })
      .expect(200)
      .end((err, res) => {
      // res will contain array of all clients
        if (err) return done(err);
        if (res.body.errors) done(res.body.errors[0].message);
        expect(res.body.data).to.exist;
        expect(res.body.data.visitsForYear).to.exist;
        const { visitsForYear } = res.body.data;
        const [firstVisit] = visitsForYear;
        expect(firstVisit).have.property('householdId');
        expect(firstVisit).have.property('date');
        expect(firstVisit).have.property('id');
        done();
      });
  });

  it('allVisits', done => {
    request.post('/graphql')
      .auth(credentials.website.username, credentials.website.password)
      .send({ query: '{ allVisits { id householdId date } }' })
      .expect(200)
      .end((err, res) => {
        if (err) return done(err);
        expect(res.body.errors).to.not.exist;
        expect(res.body.data.allVisits).be.an('array');
        expect(res.body.data.allVisits.length).be.above(0);
        done();
      });
  });

  it('recordVisit with explicit date and delete it', done => {
    const mutation = `
      mutation {
        recordVisit(householdId: 2, year: 2020, month: 1, day: 15) {
          id
          householdId
          date
        }
      }`;
    request.post('/graphql')
      .auth(credentials.website.username, credentials.website.password)
      .send({ query: mutation })
      .expect(200)
      .end((err, res) => {
        if (err) return done(err);
        expect(res.body.errors).to.not.exist;
        const visit = res.body.data.recordVisit;
        expect(visit.householdId).equal(2);
        expect(visit.date).equal('2020-01-15');

        request.post('/graphql')
          .auth(credentials.website.username, credentials.website.password)
          .send({ query: `mutation { deleteVisit(id: ${visit.id}) { id } }` })
          .expect(200)
          .end((delErr, delRes) => {
            if (delErr) return done(delErr);
            expect(delRes.body.errors).to.not.exist;
            expect(delRes.body.data.deleteVisit.id).equal(visit.id);
            done();
          });
      });
  });
});
