import { Should } from 'chai';
import credentials from '../credentials.js';
import supertest from 'supertest';

const should = new Should();
const url = 'http://localhost:4000';
const request = supertest(url);

const ENGLISH_ID = 0; // adjust if your English languageId constant differs
const SPANISH_ID = 5; // matches Spanish in your dimension notes

function gql(query, variables) {
  return request
    .post('/graphql')
    .auth(credentials.website.username, credentials.website.password)
    .send({ query, variables })
    .expect(200);
}

describe('translations', () => {
  it('returns languages, translationSets, and translations', done => {
    gql(`{
      languages { id name code }
      translationSets
      translations { set tag id languageId value }
    }`).end((err, res) => {
      if (err) return done(err);
      should.not.exist(res.body.errors);
      res.body.data.languages.should.be.an('array').with.lengthOf.above(0);
      res.body.data.translationSets.should.be.an('array').with.lengthOf.above(0);
      res.body.data.translations.should.be.an('array').with.lengthOf.above(0);
      done();
    });
  });

  it('rejects clearing an English translation to whitespace', done => {
    const mutation = `
      mutation UpdateTranslation($translation: UpdateTranslationInput!) {
        updateTranslation(translation: $translation) { id value }
      }`;
    gql(mutation, {
      translation: {
        set: 'prompt',
        id: 1,
        languageId: ENGLISH_ID,
        value: '   ',
      },
    }).end((err, res) => {
      if (err) return done(err);
      should.exist(res.body.errors);
      res.body.errors.length.should.be.above(0);
      done();
    });
  });

  it('trims non-English translations and deletes them when trimmed to empty', done => {
    const mutation = `
      mutation UpdateTranslation($translation: UpdateTranslationInput!) {
        updateTranslation(translation: $translation) {
          set
          id
          languageId
          value
        }
      }`;

    gql(mutation, {
      translation: {
        set: 'prompt',
        id: 1,
        languageId: SPANISH_ID,
        value: '  Dirección 1  ',
      },
    }).end((err, res) => {
      if (err) return done(err);
      should.not.exist(res.body.errors);
      res.body.data.updateTranslation.value.should.equal('Dirección 1');

      // Delete by sending whitespace-only value
      gql(mutation, {
        translation: {
          set: 'prompt',
          id: 1,
          languageId: SPANISH_ID,
          value: '   ',
        },
      }).end((delErr, delRes) => {
        if (delErr) return done(delErr);
        should.not.exist(delRes.body.errors);
        should.not.exist(delRes.body.data.updateTranslation);
        done();
      });
    });
  });
});
