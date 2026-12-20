import { expect } from 'chai';
import credentials from '../credentials.js';
import supertest from 'supertest';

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
      expect(res.body.errors).to.not.exist;
      expect(res.body.data.languages).be.an('array').with.lengthOf.above(0);
      expect(res.body.data.translationSets).be.an('array').with.lengthOf.above(0);
      expect(res.body.data.translations).be.an('array').with.lengthOf.above(0);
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
      expect(res.body.errors).to.exist;
      expect(res.body.errors.length).be.above(0);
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
      expect(res.body.errors).to.not.exist;
      expect(res.body.data.updateTranslation.value).equal('Dirección 1');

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
        expect(delRes.body.errors).to.not.exist;
        expect(delRes.body.data.updateTranslation).to.not.exist;
        done();
      });
    });
  });
});
