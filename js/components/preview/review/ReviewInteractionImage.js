import React, { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { SET_REVIEW_SETTINGS } from '../../../constants/reviewSettings';
import { makeStyles } from '../../../ui/styles';
import { normalizeUrlForCurrentProtocol } from '../../nglView/generatingObjects';
import { useRDKit } from '../../rdkit/RDKitContext';
import { ReviewContactDiagram } from './ReviewContactDiagram';
import { ReviewLigandImage } from './ReviewLigandImage';
import { Review3DImage } from './Review3DImage';
import { useCardView } from './ReviewCardView';

const useStyles = makeStyles({
  root: { position: 'relative', width: '100%', height: '100%', minWidth: 0, display: 'flex', flexDirection: 'column' },
  toggle: { display: 'flex', justifyContent: 'flex-end', gap: 2, flexShrink: 0, marginBottom: 2 },
  button: {
    font: 'inherit',
    fontSize: 12,
    color: 'inherit',
    backgroundColor: 'white',
    border: '1px solid #a9b4c2',
    borderRadius: 3,
    padding: '2px 6px',
    cursor: 'pointer',
    '&[aria-pressed="true"]': { background: '#3f51b5', borderColor: '#3f51b5', color: 'white' },
    '&:disabled': { opacity: 0.45, cursor: 'default' }
  },
  nav: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    minHeight: 22,
    padding: '0 40px',
    fontSize: 12
  },
  name: { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  content: { flex: '1 1 auto', minHeight: 0, overflow: 'auto' },
  message: {
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    textAlign: 'center'
  },
  profile: { fontSize: 10, textAlign: 'center', color: '#46505b' }
});

const setMember = (id, member) => (dispatch, getState) => {
  const diagramMembers = { ...getState().selectionReducers.review?.diagramMembers };
  if (member === null) delete diagramMembers[id];
  else diagramMembers[id] = member;
  dispatch({ type: SET_REVIEW_SETTINGS, settings: { diagramMembers } });
};

const memberInputs = ({ observation: obs, reviewReceptor }) => ({
  receptor: normalizeUrlForCurrentProtocol(reviewReceptor?.url),
  designReceptor: reviewReceptor?.designReceptor,
  ligand: normalizeUrlForCurrentProtocol(obs?.ligand_mol || obs?.virtual_ligand_mol),
  altloc: reviewReceptor?.altloc,
  sdf: obs?.sdf_info
});

function ContactView({ member, analysis, isDesign }) {
  const classes = useStyles();
  const ref = useRef(null);
  const { RDKitModule, initializationError } = useRDKit() || {};
  const [visible, setVisible] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [completed, setCompleted] = useState(null);
  const { receptor, designReceptor, ligand, sdf: inlineSdf, altloc } = memberInputs(member);
  // The navigator's ligand cache is keyed by the SiteObservation primary key. Legacy inline-only dataset
  // records can reuse IDs and must keep their own coordinates. The PDB cache uses basenames, which can collide.
  const cachedLigand = useSelector(
    state => ligand && state.apiReducers?.ligandData?.find(entry => entry.obsId === member.observation?.id)?.ligandData
  );
  const sdf = ligand ? cachedLigand : inlineSdf;
  useEffect(() => {
    const observer = new IntersectionObserver(entries => setVisible(entries.some(entry => entry.isIntersecting)));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!visible || !receptor || (!ligand && !sdf) || !RDKitModule) return undefined;
    let active = true;
    const request = analysis.acquire({ receptor, designReceptor, ligand, sdf, altloc }, RDKitModule);
    const finish = value => {
      if (active)
        setCompleted({ analysis, attempt, memberId: member.id, receptor, designReceptor, ligand, sdf, altloc, value });
    };
    request.promise.then(finish, error => finish({ status: 'error', reason: error.message }));
    return () => {
      active = false;
      request.release();
    };
  }, [analysis, attempt, member.id, receptor, designReceptor, ligand, sdf, altloc, RDKitModule, visible]);
  let result = { status: 'pending' };
  if (!receptor && designReceptor === 'desolvated') result = { status: 'missing-desolvated' };
  else if (!receptor && isDesign) result = { status: 'missing-reference' };
  else if (!receptor || (!ligand && !sdf)) result = { status: 'missing' };
  else if (!RDKitModule) result = { status: initializationError ? 'unavailable' : 'toolkit' };
  else if (
    completed?.analysis === analysis &&
    completed.attempt === attempt &&
    completed.memberId === member.id &&
    completed.ligand === ligand &&
    completed.receptor === receptor &&
    completed.designReceptor === designReceptor &&
    completed.sdf === sdf &&
    completed.altloc === altloc
  )
    result = completed.value;
  const messages = {
    toolkit: 'Loading RDKit…',
    pending: 'Calculating contacts…',
    empty: 'No contacts with these settings.',
    missing: 'Paired receptor or ligand coordinates are missing.',
    'missing-desolvated': 'The water-free receptor file for this design is unavailable.',
    'missing-reference': 'The reference receptor for this design could not be identified.',
    unavailable: 'RDKit drawing is unavailable.',
    unsupported: 'Unsupported structure.',
    error: 'Contact calculation failed.'
  };
  return (
    <>
      <div
        className={classes.content}
        ref={ref}
        aria-live="polite"
        aria-busy={result.status === 'pending' || result.status === 'toolkit'}
      >
        {result.status === 'ready' ? (
          <ReviewContactDiagram graph={result.graph} depiction={result.depiction} label={member.label} />
        ) : (
          <div className={classes.message}>
            <span>
              {messages[result.status]} {['unsupported', 'error'].includes(result.status) && result.reason}
            </span>
            {result.status === 'error' && (
              <button type="button" className={classes.button} onClick={() => setAttempt(n => n + 1)}>
                Retry
              </button>
            )}
          </div>
        )}
      </div>
      <div
        className={classes.profile}
        title="Moorhen/Coot ligand–receptor hydrogen bonds, salt bridges (4 Å) and XH–π interactions."
      >
        Moorhen · ligand contacts{result.graph?.profile.conformer && ` · conformer ${result.graph.profile.conformer}`}
      </div>
    </>
  );
}

export function ReviewInteractionImage({ item, analysis, sceneKey }) {
  const classes = useStyles();
  const dispatch = useDispatch();
  const selected = useSelector(state => state.selectionReducers.review?.diagramMembers?.[item.id]);
  const { camera, mode, selectMode } = useCardView();
  const members = [
    item,
    ...(item.inspirations || []),
    ...(item.missingInspirationIds || []).map(id => ({ id, label: id }))
  ];
  const current = members.findIndex(member => member.id === (selected ?? item.id));
  const member = members[current];
  const change = id => dispatch(setMember(item.id, id));
  const changeMode = next => {
    if (next === mode) return;
    selectMode(next);
    if (next === 'Interactions' && selected == null) change(item.id);
    if (next === '2D' && selected != null) change(null);
  };
  return (
    <div className={classes.root}>
      <div className={classes.toggle} role="group" aria-label={`View mode for ${item.label}`}>
        {['2D', 'Interactions', '3D'].map(option => (
          <button
            key={option}
            className={classes.button}
            type="button"
            aria-pressed={option === mode}
            onClick={() => changeMode(option)}
          >
            {option}
          </button>
        ))}
      </div>
      {mode === '3D' ? (
        <Review3DImage key={sceneKey} item={item} camera={camera} />
      ) : mode === 'Interactions' ? (
        <>
          <div className={classes.nav} aria-label="Interaction diagram member">
            <button
              type="button"
              className={classes.button}
              aria-label="Previous diagram member"
              disabled={current <= 0}
              onClick={() => change(members[current - 1].id)}
            >
              ‹
            </button>
            <span className={classes.name} title={member?.label || selected}>
              {current === 0 ? 'Design' : 'Inspiration'} ·{' '}
              {current === 0 ? member.designId || member.label : member?.label || selected}
            </span>
            <button
              type="button"
              className={classes.button}
              aria-label="Next diagram member"
              disabled={current === members.length - 1}
              onClick={() => change(members[current + 1].id)}
            >
              ›
            </button>
          </div>
          {member ? (
            <ContactView key={member.id} member={member} analysis={analysis} isDesign={current === 0} />
          ) : (
            <div className={classes.message} role="status">
              The saved inspiration is unavailable.
            </div>
          )}
        </>
      ) : (
        <div className={classes.content}>
          <ReviewLigandImage item={item} />
        </div>
      )}
    </div>
  );
}
