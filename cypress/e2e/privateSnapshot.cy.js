describe('Opening a private snapshot link while signed out', () => {
  const projectId = 7001;
  const snapshotId = 9001;

  [
    { statusCode: 403, detail: 'You do not have permission to perform this action.' },
    { statusCode: 404, detail: 'Not found.' }
  ].forEach(({ statusCode, detail }) => {
    it(`shows the login hint when the snapshot API returns ${statusCode}`, () => {
      cy.intercept(
        { method: 'GET', pathname: `/api/snapshots/${snapshotId}` },
        { statusCode, body: { detail } }
      ).as('privateSnapshot');

      cy.visit(`/viewer/react/projects/${projectId}/${snapshotId}`);
      cy.window().its('DJANGO_CONTEXT.authenticated').should('equal', false);
      cy.wait('@privateSnapshot').its('response.statusCode').should('equal', statusCode);
      cy.contains('[role="alert"]', /^Not a valid snapshot\.\s+Do you need to be logged in\?$/).should('be.visible');
      cy.get('#major_view').should('not.exist');
    });
  });
});
