import { spotTakenEn } from '../src/i18n/spotTakenEn';
import { spotTakenFr } from '../src/i18n/spotTakenFr';

describe('what Palier asks when no other spot is free (story #220, decision 022)', () => {
  it('names the reported spot as the answer left, and staff otherwise, in French and in English', () => {
    expect(spotTakenFr.noneFree).toBe('Aucune autre place libre pour votre véhicule — si %{number} s’est libérée, garez-vous-y et indiquez %{number} ; sinon, adressez-vous au personnel');
    expect(spotTakenEn.noneFree).toBe('No other free spot for your vehicle — if %{number} is free again, park there and enter %{number}; otherwise, ask staff');
  });
});
