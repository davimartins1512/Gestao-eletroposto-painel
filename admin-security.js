/* Administrative password change. Credentials are passed only to Supabase Auth. */
(function (root) {
  'use strict';
  const messages = {
    invalid: 'Confira a senha atual e a confirmação da nova senha.',
    weak: 'Use uma senha nova com pelo menos 12 caracteres (até 72 bytes).',
    same: 'Escolha uma senha diferente da atual.',
    verify: 'Não foi possível confirmar sua identidade. Confira sua senha atual.',
    factor: 'Confirme o código de seis dígitos do seu autenticador.',
    unsupported: 'O método de autenticação cadastrado não é compatível com este formulário. Procure o administrador.',
    update: 'Não foi possível trocar a senha. Confira as exigências de segurança e tente novamente.'
  };
  function securityError(code) {
    const error = new Error(messages[code]);
    error.code = code;
    return error;
  }
  function validatePassword(current, next, confirmation) {
    if (!current || next !== confirmation) throw securityError('invalid');
    if (Array.from(next).length < 12 || new TextEncoder().encode(next).length > 72) throw securityError('weak');
    if (current === next) throw securityError('same');
  }
  function verifiedTotp(factors) {
    return (factors?.all || factors?.totp || []).filter(f => f.status === 'verified' && f.factor_type === 'totp');
  }
  async function changePassword({ auth, createIsolatedClient, currentPassword, newPassword, confirmPassword, factorId, code }) {
    validatePassword(currentPassword, newPassword, confirmPassword);
    const { data: identity, error: identityError } = await auth.getUser();
    const user = identity?.user;
    if (identityError || !user?.id || !user.email) throw securityError('verify');
    const isolated = createIsolatedClient();
    let signedIn = false, changed = false, revoked = false;
    try {
      const { data, error } = await isolated.auth.signInWithPassword({ email: user.email, password: currentPassword });
      if (error || !data?.session || data.user?.id !== user.id) {
        signedIn = Boolean(data?.session);
        throw securityError('verify');
      }
      signedIn = true;
      const { data: factorData, error: factorError } = await isolated.auth.mfa.listFactors();
      if (factorError || !factorData) throw securityError('verify');
      const enrolled = (factorData.all || []).filter(f => f.status === 'verified');
      const totp = verifiedTotp(factorData);
      if (enrolled.length || totp.length) {
        if (!totp.length) throw securityError('unsupported');
        const factor = totp.find(f => f.id === factorId) || (totp.length === 1 && !factorId ? totp[0] : null);
        if (!factor || !/^\d{6}$/.test(code || '')) throw securityError('factor');
        const { error: challengeError } = await isolated.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
        if (challengeError) throw securityError('factor');
        const { data: assurance, error: assuranceError } = await isolated.auth.mfa.getAuthenticatorAssuranceLevel();
        if (assuranceError || assurance?.currentLevel !== 'aal2') throw securityError('factor');
      }
      const { error: updateError } = await isolated.auth.updateUser({ password: newPassword, current_password: currentPassword });
      if (updateError) throw securityError('update');
      changed = true;
      // Revoke refresh sessions on all devices. Existing access JWTs may
      // remain valid until their expiry unless the server checks session IDs.
      const { error: revokeError } = await isolated.auth.signOut({ scope: 'global' });
      revoked = !revokeError;
      return { changed: true, revoked };
    } catch (error) {
      // If the password update succeeded, accurately report any later failure.
      if (changed) return { changed: true, revoked: false };
      if (error?.code && Object.hasOwn(messages, error.code)) throw error;
      throw securityError('verify');
    } finally {
      if (signedIn && !revoked) {
        try { await isolated.auth.signOut({ scope: 'local' }); } catch { /* do not mask the original outcome */ }
      }
    }
  }
  root.AndreaoSecurity = Object.freeze({ changePassword, validatePassword, verifiedTotp });
})(globalThis);
