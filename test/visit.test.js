import { Should } from 'chai';
import credentials from '../credentials.js';
import supertest from 'supertest';

const should = new Should();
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
        should.exist(res.body.data);
        should.exist(res.body.data.visitsForHousehold);
        // assume there are clients in the database
        res.body.data.visitsForHousehold.should.have.lengthOf.above(0);
        res.body.data.visitsForHousehold[0].should.have.property('householdId');
        res.body.data.visitsForHousehold[0].should.have.property('date');
        res.body.data.visitsForHousehold[0].should.have.property('id');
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
        should.exist(res.body.data);
        should.exist(res.body.data.visitsForYear);
        const { visitsForYear } = res.body.data;
        const [firstVisit] = visitsForYear;
        firstVisit.should.have.property('householdId');
        firstVisit.should.have.property('date');
        firstVisit.should.have.property('id');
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
        should.not.exist(res.body.errors);
        res.body.data.allVisits.should.be.an('array');
        res.body.data.allVisits.length.should.be.above(0);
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
        should.not.exist(res.body.errors);
        const visit = res.body.data.recordVisit;
        visit.householdId.should.equal(2);
        visit.date.should.equal('2020-01-15');

        request.post('/graphql')
          .auth(credentials.website.username, credentials.website.password)
          .send({ query: `mutation { deleteVisit(id: ${visit.id}) { id } }` })
          .expect(200)
          .end((delErr, delRes) => {
            if (delErr) return done(delErr);
            should.not.exist(delRes.body.errors);
            delRes.body.data.deleteVisit.id.should.equal(visit.id);
            done();
          });
      });
  });
});
