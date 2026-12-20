import { expect } from 'chai';
import credentials from '../credentials.js';
import supertest from 'supertest';

const url = `http://localhost:4000`;
const request = supertest(url);

describe('mutations', () => {
  let newHousehold = null;
  const newVisitIds = [];
  let newClient = null;

  it('create a new household', done => {
    request.post('/graphql')
      .auth(credentials.website.username, credentials.website.password)
      .send({ query: `mutation{
      createNewHousehold {
        id
        address1
        address2
        cityId
        zip
        incomeLevelId
        note
        clients { id }
      }
    }` })
      .expect(200)
      .end((err, res) => {
        if (err) return done(err);
        expect(res.body.data).to.exist;
        expect(res.body.data.createNewHousehold).to.exist;

        newHousehold = res.body.data.createNewHousehold;

        expect(newHousehold).have.property('id');
        expect(newHousehold).have.property('address1');
        expect(newHousehold).have.property('address2');
        expect(newHousehold).have.property('cityId');
        expect(newHousehold).have.property('zip');
        expect(newHousehold).have.property('incomeLevelId');
        expect(newHousehold).have.property('note');

        expect(newHousehold.id).not.equal(-1);
        expect(newHousehold.id).not.equal(1);
        expect(newHousehold.address1).equal('');
        expect(newHousehold.address2).equal('');
        expect(newHousehold.cityId).equal(0);
        expect(newHousehold.zip).equal('');
        expect(newHousehold.incomeLevelId).equal(0);
        expect(newHousehold.note).equal('');

        done();
      });
  });

  it('new household should NOT get a visit recorded automatically', done => {
    request.post('/graphql')
      .auth(credentials.website.username, credentials.website.password)
      .send({ query: `{
      visitsForHousehold(householdId: ${newHousehold.id}) {
        id
        date
        householdId
      }
    }` })
      .expect(200)
      .end((err, res) => {
        if (err) return done(err);
        if (res.body.errors) done(res.body.errors[0].message);
        expect(res.body.data).to.exist;
        expect(res.body.data.visitsForHousehold).to.exist;
        expect(res.body.data.visitsForHousehold).have.lengthOf(0);

        done();
      });
  });

  it('create a new client', done => {
    request.post('/graphql')
      .auth(credentials.website.username, credentials.website.password)
      .send({ query: `mutation {
  newClient:createNewClient {
    id
    name
    disabled
    birthYear
    genderId
    refugeeImmigrantStatus
    speaksEnglish
    militaryStatusId
    ethnicityId
    phoneNumber
    raceId
  }
}` })
      .expect(200)
      .end((err, res) => {
        if (err) return done(err);
        expect(res.body.data).to.exist;
        expect(res.body.data.newClient).to.exist;

        ({ newClient } = res.body.data);

        expect(newClient.id).not.equal(-1);
        expect(newClient.id).not.equal(0);
        expect(newClient.id).not.equal(1);

        done();
      });
  });

  it('try and update the new household w/o the new client', done => {
    newHousehold.address1 = 'four';
    newHousehold.address2 = 'five';
    newHousehold.cityId = 2;
    newHousehold.zip = '98008';
    newHousehold.incomeLevelId = 2;
    newHousehold.note = 'six';

    const query = `
mutation saveHouseholdChanges($household: HouseholdInput!){
  updateHousehold(household: $household) {
    id
    address1
    address2
    cityId
    zip
    incomeLevelId
    note
  }
}`;
    const variables = { household: newHousehold };
    request.post('/graphql')
      .auth(credentials.website.username, credentials.website.password)
      .send({ query, variables })
      .expect(200)
      .end((err, res) => {
        if (err) return done(err);

        expect(res.body.errors).to.exist;
        expect(res.body.errors.length).be.greaterThan(0);
        expect(res.body.errors[0].message).to.exist;

        expect(res.body.errors[0].message).equal('there must be at least one client');

        done();
      });
  });

  it('try and update the new household w/ the new client but w/o a name', done => {
    newHousehold.clients.push(newClient);

    const query = `
mutation saveHouseholdChanges($household: HouseholdInput!){
  updateHousehold(household: $household) {
    id
    address1
    address2
    cityId
    zip
    incomeLevelId
    note
  }
}`;
    const variables = { household: newHousehold };
    request.post('/graphql')
      .auth(credentials.website.username, credentials.website.password)
      .send({ query, variables })
      .expect(200)
      .end((err, res) => {
        if (err) return done(err);

        expect(res.body.errors).to.exist;
        expect(res.body.errors.length).be.greaterThan(0);
        expect(res.body.errors[0].message).to.exist;

        expect(res.body.errors[0].message).equal('every client must have a name');

        done();
      });
  });

  it('update the new household w/ the new client', done => {
    newClient.name = 'bob';

    const query = `
mutation saveHouseholdChanges($household: HouseholdInput!){
  updateHousehold(household: $household) {
    id
    address1
    address2
    cityId
    zip
    incomeLevelId
    note
  }
}`;
    const variables = { household: newHousehold };
    request.post('/graphql')
      .auth(credentials.website.username, credentials.website.password)
      .send({ query, variables })
      .expect(200)
      .end((err, res) => {
        if (err) return done(err);
        if (res.body.errors) done(res.body.errors[0].message);

        expect(res.body.data).to.exist;
        expect(res.body.data.updateHousehold).to.exist;

        expect(res.body.data.updateHousehold).have.property('id');
        expect(res.body.data.updateHousehold).have.property('address1');
        expect(res.body.data.updateHousehold).have.property('address2');
        expect(res.body.data.updateHousehold).have.property('cityId');
        expect(res.body.data.updateHousehold).have.property('zip');
        expect(res.body.data.updateHousehold).have.property('incomeLevelId');
        expect(res.body.data.updateHousehold).have.property('note');

        expect(res.body.data.updateHousehold.id).equal(newHousehold.id);
        expect(res.body.data.updateHousehold.address1).equal('four');
        expect(res.body.data.updateHousehold.address2).equal('five');
        expect(res.body.data.updateHousehold.cityId).equal(2);
        expect(res.body.data.updateHousehold.zip).equal('98008');
        expect(res.body.data.updateHousehold.incomeLevelId).equal(2);
        expect(res.body.data.updateHousehold.note).equal('six');


        done();
      });
  });

  it('updating a household should not record a visit', done => {
    request.post('/graphql')
      .auth(credentials.website.username, credentials.website.password)
      .send({ query: `{
      visitsForHousehold(householdId: ${newHousehold.id}) {
        id
        date
        householdId
      }
    }` })
      .expect(200)
      .end((err, res) => {
        if (err) return done(err);
        expect(res.body.data).to.exist;
        expect(res.body.data.visitsForHousehold).to.exist;
        expect(res.body.data.visitsForHousehold).have.lengthOf(0);

        done();
      });
  });

  it('record a visit', done => {
    const query = `
      mutation { recordVisit(householdId:${newHousehold.id}) {
        id
        date
        householdId
      }
    }`;
    request.post('/graphql')
      .auth(credentials.website.username, credentials.website.password)
      .send({ query })
      .expect(200)
      .end((err, res) => {
        if (err) return done(err);
        expect(res.body.data).to.exist;
        expect(res.body.data.recordVisit).to.exist;

        expect(res.body.data.recordVisit).have.property('id');
        expect(res.body.data.recordVisit).have.property('householdId');
        expect(res.body.data.recordVisit).have.property('date');

        expect(res.body.data.recordVisit.householdId).equal(newHousehold.id);

        newVisitIds.push(res.body.data.recordVisit.id);

        done();
      });
  });

  it('delete a visit', done => {
    const visitId = newVisitIds.pop();
    const query = `
      mutation { deleteVisit(
        id:${visitId},
      ) {
        id
        date
        householdId
      }
    }`;
    request.post('/graphql')
      .auth(credentials.website.username, credentials.website.password)
      .send({ query })
      .expect(200)
      .end((err, res) => {
        if (err) return done(err);
        expect(res.body.data).to.exist;
        expect(res.body.data.deleteVisit).to.exist;

        expect(res.body.data.deleteVisit).have.property('id');
        expect(res.body.data.deleteVisit).have.property('householdId');
        expect(res.body.data.deleteVisit).have.property('date');

        done();
      });
  });

  it('deleteVisit on non-existent id returns error or null', done => {
    request.post('/graphql')
      .auth(credentials.website.username, credentials.website.password)
      .send({ query: 'mutation { deleteVisit(id: -999999) { id } }' })
      .expect(200)
      .end((err, res) => {
        if (err) return done(err);
        const hasError = Array.isArray(res.body.errors) && res.body.errors.length > 0;
        const isNull = res.body.data && res.body.data.deleteVisit === null;
        expect(hasError || isNull).to.equal(true);
        done();
      });
  });
});
