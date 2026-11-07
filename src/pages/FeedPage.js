import React, {
  useEffect, useMemo, useRef, useState,
} from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { makeStyles } from '@material-ui/styles';
import { useIntl } from 'react-intl';
import {
  Paper, IconButton, Tooltip, CircularProgress, Grid, Button, Divider, Typography, Menu, MenuItem,
  TextField,
} from '@material-ui/core';
import FlagOutlined from '@material-ui/icons/FlagOutlined';
import ScheduleOutlined from '@material-ui/icons/ScheduleOutlined';
import EditOutlined from '@material-ui/icons/EditOutlined';
import MoreVert from '@material-ui/icons/MoreVert';
import DeleteOutline from '@material-ui/icons/DeleteOutline';
import Send from '@material-ui/icons/Send';
import AttachFileOutlined from '@material-ui/icons/AttachFileOutlined';
import VisibilityOutlined from '@material-ui/icons/VisibilityOutlined';
import GetAppOutlined from '@material-ui/icons/GetAppOutlined';
import Close from '@material-ui/icons/Close';
import {
  Helmet, useTranslations, useModulesManager, useHistory, journalize, ProgressOrError,
  formatMessageWithValues, baseApiUrl, TextInput, coreConfirm, clearConfirm, SearcherPane,
} from '@openimis/fe-core';
import {
  MODULE_NAME, RIGHT_POST_MANAGE, RIGHT_POST_PUBLISH, RIGHT_POST_DELETE, COMMS_ROUTE_FEED,
} from '../constants';
import {
  fetchPosts, savePost, deletePost, setPostPublished, setPostPinned,
  uploadPostAttachment, deletePostAttachment, uploadPostInlineImage, submitPostForApproval,
} from '../actions';
import RichTextEditor from '../components/RichTextEditor';
import TemplatePicker from '../components/TemplatePicker';
import { PostTypePicker } from '../pickers/ConstantPickers';
import RichText from '../components/RichText';
import { htmlToText, sanitizeHtml } from '../components/htmlSanitize';
import { parseDate, relTime } from '../utils/dates';

const MAX_LEN = 1200;
const FEED_LIMIT = 100;
const STATE_LABELS = {
  published: 'communications.post.published',
  pending: 'communications.approval.status.pending',
  rejected: 'communications.approval.status.rejected',
  draft: 'communications.post.draft',
};
function postState(p) {
  if (p.isPublished) return 'published';
  if (p.approvalStatus === 'PENDING') return 'pending';
  if (p.approvalStatus === 'REJECTED') return 'rejected';
  return 'draft';
}
const postAttachmentUrl = (att, inline) => `${baseApiUrl}/communications/post-attachments/${att.uuid}/download/${inline ? '?inline=1' : ''}`;

function formatBytes(n) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '';
  const b = Number(n);
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${Math.round(b / 1024)} KB`;
  return `${(b / (1024 * 1024)).toFixed(1)} MB`;
}

function fileKind(name, type) {
  const ext = (name || '').split('.').pop().toLowerCase();
  const t = (type || '').toLowerCase();
  if (t.includes('pdf') || ext === 'pdf') return 'PDF';
  if (t.startsWith('image/') || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp'].includes(ext)) return 'IMG';
  if (t.includes('sheet') || t.includes('excel') || ['xls', 'xlsx', 'csv'].includes(ext)) return 'XLS';
  if (t.includes('word') || ['doc', 'docx'].includes(ext)) return 'DOC';
  if (t.includes('presentation') || ['ppt', 'pptx'].includes(ext)) return 'PPT';
  if (['zip', 'rar', '7z', 'gz'].includes(ext)) return 'ZIP';
  return (ext || 'FILE').slice(0, 4).toUpperCase();
}
const bodyImages = (html) => {
  const srcs = [];
  sanitizeHtml(html || '').replace(/<img[^>]*\ssrc="([^"]+)"/gi, (m, src) => { srcs.push(src.replace(/&amp;/g, '&')); return m; });
  return srcs;
};
const isImage = (att) => fileKind(att.fileName, att.fileType) === 'IMG'
  || (att.fileType || '').toLowerCase().includes('pdf');

const useStyles = makeStyles((theme) => {
  const teal = theme.palette.primary.main;
  const border = '#e2e8e3';
  const muted = '#5c6e64';
  const ink = '#152219';
  return {
    page: { ...theme.page, width: '100%' },
    paper: theme.paper.paper,
    tableTitle: theme.table.title,
    item: theme.paper.item,
    composer: { margin: '0 0 16px' },
    feedList: { marginTop: 16 },
    filterForm: { padding: 0 },
    filterItem: { padding: theme.spacing(1) },
    filterLabel: { color: teal },
    composerFooter: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 12, flexWrap: 'wrap' },
    fieldCaption: { display: 'block', color: teal, fontSize: '0.75rem', marginBottom: 8 },

    header: { display: 'flex', alignItems: 'flex-start', gap: 16, margin: '4px 0 20px', flexWrap: 'wrap' },
    headerText: { flex: 1, minWidth: 240 },
    h1: { fontSize: 30, fontWeight: 800, color: ink, margin: '4px 0 4px', lineHeight: 1.1 },
    subtitle: { color: muted, fontSize: 14.5, margin: 0 },
    headerAction: { alignSelf: 'center' },

    composerPrompt: {
      flex: 1, textAlign: 'left', background: 'none', border: 0, borderBottom: '1px solid rgba(0,0,0,.42)',
      width: '100%', padding: '8px 0', fontSize: 15, color: muted, cursor: 'text', fontFamily: 'inherit',
      '&:hover': { borderBottomColor: ink },
      '&:focus-visible': { outline: 'none', borderBottom: `2px solid ${teal}` },
    },
    templateNote: { color: muted, fontSize: 13, marginTop: 6 },

    counter: { color: muted, fontSize: 12.5, fontWeight: 600 },
    counterOver: { color: '#c0392b' },

    footerHint: { color: muted, fontSize: 13 },
    linkBtn: {
      background: 'none', border: 0, color: teal, fontWeight: 700, fontSize: 13, cursor: 'pointer', padding: 0, fontFamily: 'inherit',
      '&:hover': { textDecoration: 'underline' },
      '&:focus-visible': { outline: 'none', boxShadow: `0 0 0 3px ${teal}40`, borderRadius: 4 },
    },


    sectionHead: { display: 'flex', alignItems: 'center', gap: 8, color: muted, fontWeight: 800, fontSize: 12, letterSpacing: 1, textTransform: 'uppercase', margin: '20px 0 12px' },
    empty: { textAlign: 'center', color: muted, padding: '40px 16px', margin: '0 0 16px' },

    card: { marginBottom: 16, scrollMarginTop: 96 },
    cardFocused: { outline: `2px solid ${teal}` },
    cardBody: { padding: '4px 16px 16px' },
    singleBar: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, margin: '0 0 16px' },
    cardTop: { display: 'flex', alignItems: 'center', gap: 12 },
    pinActive: { color: teal },
    cardMain: { flex: 1, minWidth: 0 },
    titleRow: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
    cardTitle: { fontSize: 16, fontWeight: 500, color: 'inherit', margin: 0 },
    badge: { fontSize: 11, fontWeight: 800, borderRadius: 6, padding: '2px 8px', letterSpacing: 0.3 },
    badge_published: { color: '#1b5e20', background: '#e3f4e6' },
    badge_pending: { color: '#8a5a00', background: '#fef3c7' },
    badge_rejected: { color: theme.palette.error.main, background: '#fdecea' },
    badge_draft: { color: muted, background: '#eef1ef' },
    pinnedBadge: { display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 800, color: teal, background: `${teal}14`, borderRadius: 6, padding: '2px 8px' },
    metaLine: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', color: muted, fontSize: 13, margin: '6px 0 0' },
    typeTag: { fontWeight: 800, color: ink },
    dot: { color: '#c3cec8' },
    actions: { display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0 },
    body: {
      color: '#25322c', fontSize: 14.5, lineHeight: 1.6, margin: '12px 0 0',
      '& p': { margin: '0 0 8px' },
      '& h2': { fontSize: 19, fontWeight: 800, margin: '4px 0 8px' },
      '& h3': { fontSize: 16.5, fontWeight: 800, margin: '4px 0 8px' },
      '& ul, & ol': { margin: '0 0 8px', paddingLeft: 22 },
      '& a': { color: teal, textDecoration: 'underline' },
      '& img': {
        display: 'block', maxWidth: '100%', maxHeight: 400, width: 'auto', height: 'auto',
        borderRadius: 4, margin: '8px 0', cursor: 'zoom-in',
      },
    },
    bodyClamp: { maxHeight: 70, overflow: 'hidden', maskImage: 'linear-gradient(#000 60%, transparent)', WebkitMaskImage: 'linear-gradient(#000 60%, transparent)' },
    thumbs: { display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 },
    thumb: {
      display: 'block', height: 96, maxWidth: 200, objectFit: 'cover', borderRadius: 4,
      border: `1px solid ${border}`, cursor: 'zoom-in',
    },
    cardFooter: { marginTop: 14 },
    menuIcon: { marginRight: 12, color: muted },
    delHover: { '&:hover': { color: '#c0392b', background: 'rgba(192,57,43,.08)' } },

    staged: { display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 12 },
    attachHeader: { display: 'flex', alignItems: 'center', gap: 6, color: muted, fontWeight: 800, fontSize: 11, letterSpacing: 0.8, textTransform: 'uppercase', margin: '16px 0 10px' },
    attachList: { display: 'flex', flexWrap: 'wrap', gap: 10 },
    attachCard: {
      display: 'inline-flex', alignItems: 'center', gap: 10, border: `1px solid ${border}`, borderRadius: 10,
      padding: '8px 10px', background: '#fafcfb', maxWidth: 340, minWidth: 220,
    },
    attachBadge: {
      flexShrink: 0, width: 34, height: 34, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: `${teal}14`, color: teal, fontSize: 10, fontWeight: 900, letterSpacing: 0.3,
    },
    rejection: {
      marginTop: 12, padding: 12, borderRadius: 4, border: `1px solid ${border}`, background: '#fafafa',
    },
    rejectionLabel: { color: theme.palette.error.main, fontWeight: 700, fontSize: 13, marginBottom: 4 },
    rejectionText: { color: ink, fontSize: 14, lineHeight: 1.5 },
    attachInfo: { minWidth: 0, flex: 1 },
    attachName: { fontWeight: 700, color: ink, fontSize: 13.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
    attachSub: { color: muted, fontSize: 11.5, marginTop: 1, textTransform: 'uppercase', letterSpacing: 0.3 },
    attachActions: { display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0 },
  };
});

function AttachmentCard({
  classes, fm, att, onDelete,
}) {
  const kind = fileKind(att.fileName, att.fileType);
  const sub = [formatBytes(att.fileSize), kind].filter(Boolean).join(' · ');
  return (
    <div className={classes.attachCard}>
      <span className={classes.attachBadge}>{kind}</span>
      <div className={classes.attachInfo}>
        <div className={classes.attachName} title={att.fileName}>{att.fileName}</div>
        <div className={classes.attachSub}>{sub}</div>
      </div>
      <div className={classes.attachActions}>
        {isImage(att) && (
          <Tooltip title={fm('communications.attachment.view')}>
            <IconButton size="small" component="a" href={postAttachmentUrl(att, true)} target="_blank" rel="noopener" aria-label={fm('communications.attachment.view')}>
              <VisibilityOutlined fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
        <Tooltip title={fm('communications.attachment.download')}>
          <IconButton size="small" component="a" href={postAttachmentUrl(att, false)} aria-label={fm('communications.attachment.download')}>
            <GetAppOutlined fontSize="small" />
          </IconButton>
        </Tooltip>
        {onDelete && (
          <Tooltip title={fm('communications.attachment.delete')}>
            <IconButton size="small" className={classes.delHover} onClick={() => onDelete(att)} aria-label={fm('communications.attachment.delete')}>
              <DeleteOutline fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      </div>
    </div>
  );
}

function PostCard({ ctx, post }) {
  const {
    classes, fm, fmv, canManage, canPublish, canDelete, onPin, onPublish, onEdit, onDelete, onSubmitForApproval,
    focusUuid,
  } = ctx;
  const attachments = post.attachments || [];
  const focused = !!focusUuid && post.uuid === focusUuid;
  const [expanded, setExpanded] = useState(focused);
  const [menuAnchor, setMenuAnchor] = useState(null);
  const published = post.isPublished;
  const state = postState(post);
  const images = useMemo(() => bodyImages(post.body), [post.body]);
  const excerpt = useMemo(() => (post.body || '').replace(/<img[^>]*>/gi, ''), [post.body]);
  const excerptText = htmlToText(excerpt).trim();
  const long = excerptText.length > 260 || images.length > 0 || /<(h2|h3|ul|ol)[\s>]/i.test(post.body || '');
  const collapsed = long && !expanded;
  const openImage = (e) => {
    if (e.target.tagName === 'IMG') window.open(e.target.src, '_blank', 'noopener');
  };

  return (
    <Paper id={`post-${post.uuid}`} className={`${classes.card} ${focused ? classes.cardFocused : ''}`}>
      <div className={`${classes.tableTitle} ${classes.cardTop}`}>
        <div className={classes.cardMain}>
          <div className={classes.titleRow}>
            <h3 className={classes.cardTitle}>{post.title}</h3>
            {post.isPinned && (
              <span className={classes.pinnedBadge}><FlagOutlined style={{ fontSize: 13 }} />{fm('communications.post.pinnedBadge')}</span>
            )}
            <Tooltip title={state === 'pending' ? fm('communications.post.pendingApproval') : ''}>
              <span className={`${classes.badge} ${classes[`badge_${state}`]}`}>
                {fm(STATE_LABELS[state])}
              </span>
            </Tooltip>
          </div>
          <p className={classes.metaLine}>
            <span>{post.userCreated?.username || '—'}</span>
            <span className={classes.dot}>·</span>
            <span>{relTime(post.publishedAt || post.dateCreated)}</span>
            <span className={classes.dot}>·</span>
            <span className={classes.typeTag}>{fm(`communications.postType.${post.postType}`)}</span>
          </p>
        </div>
        {(canManage || canPublish || canDelete) && (
          <div className={classes.actions}>
            {canPublish && (
              <Tooltip title={fm(post.isPinned ? 'communications.action.unpin' : 'communications.action.pin')}>
                <IconButton
                  size="small"
                  aria-label={fm(post.isPinned ? 'communications.action.unpin' : 'communications.action.pin')}
                  onClick={() => onPin(post)}
                  className={post.isPinned ? classes.pinActive : undefined}
                >
                  <FlagOutlined fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            {canManage && (
              <Tooltip title={fm('communications.action.edit')}>
                <IconButton size="small" aria-label={fm('communications.action.edit')} onClick={() => onEdit(post)}><EditOutlined fontSize="small" /></IconButton>
              </Tooltip>
            )}
            {(canPublish || canDelete) && (
              <Tooltip title={fm('communications.action.more')}>
                <IconButton
                  size="small"
                  aria-label={fm('communications.action.more')}
                  aria-haspopup="true"
                  onClick={(e) => setMenuAnchor(e.currentTarget)}
                >
                  <MoreVert fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            <Menu anchorEl={menuAnchor} keepMounted={false} open={!!menuAnchor} onClose={() => setMenuAnchor(null)}>
              {canPublish && (published || post.canPublish) && (
                <MenuItem
                  onClick={() => {
                    setMenuAnchor(null);
                    onPublish(post);
                  }}
                >
                  <Send fontSize="small" className={classes.menuIcon} />
                  {fm(published ? 'communications.post.unpublish' : 'communications.post.publish')}
                </MenuItem>
              )}
              {canDelete && (
                <MenuItem
                  onClick={() => {
                    setMenuAnchor(null);
                    onDelete(post);
                  }}
                >
                  <DeleteOutline fontSize="small" className={classes.menuIcon} />
                  {fm('communications.action.delete')}
                </MenuItem>
              )}
            </Menu>
          </div>
        )}
      </div>
      <Divider />
      <div className={classes.cardBody}>
        {post.rejectionReason && (
          <div className={classes.rejection}>
            <div className={classes.rejectionLabel}>
              {fm('communications.post.rejectionReason')}
            </div>
            <div className={classes.rejectionText}>
              {post.rejectionReason}
            </div>
          </div>
        )}

        {post.body && (
          <>
            {collapsed && excerptText && <RichText html={excerpt} className={`${classes.body} ${classes.bodyClamp}`} />}
            {collapsed && images.length > 0 && (
              <div className={classes.thumbs}>
                {images.map((src) => (
                  <a key={src} href={src} target="_blank" rel="noopener noreferrer" aria-label={fm('communications.post.openImage')}>
                    <img src={src} alt="" className={classes.thumb} />
                  </a>
                ))}
              </div>
            )}
            {!collapsed && (
              // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
              <div onClick={openImage}>
                <RichText html={post.body} className={classes.body} />
              </div>
            )}
            {long && (
              <button type="button" className={classes.linkBtn} style={{ display: 'block', marginTop: 8 }} onClick={() => setExpanded((v) => !v)}>
                {fm(expanded ? 'communications.readLess' : 'communications.readMore')}
              </button>
            )}
          </>
        )}

        {attachments.length > 0 && (
          <>
            <div className={classes.attachHeader}>
              <AttachFileOutlined style={{ fontSize: 13 }} />
              {fmv('communications.post.attachmentCount', { count: attachments.length })}
            </div>
            <div className={classes.attachList}>
              {attachments.map((a) => (
                <AttachmentCard
                  key={a.uuid || a.id} classes={classes} fm={fm} att={a}
                  onDelete={null}
                />
              ))}
            </div>
          </>
        )}

        {!published && state !== 'pending' && canManage && !canPublish && onSubmitForApproval && (
          <div className={classes.cardFooter}>
            <Button variant="outlined" color="primary" size="small" onClick={() => onSubmitForApproval(post)}>
              {fm('communications.post.submitForApproval')}
            </Button>
          </div>
        )}
      </div>
    </Paper>
  );
}

function FeedPage({ match }) {
  const classes = useStyles();
  const intl = useIntl();
  const dispatch = useDispatch();
  const modulesManager = useModulesManager();
  const history = useHistory();
  const { formatMessage } = useTranslations(MODULE_NAME, modulesManager);
  const fm = (id) => formatMessage(id);
  const fmv = (id, values) => formatMessageWithValues(intl, MODULE_NAME, id, values);

  const user = useSelector((s) => s.core.user);
  const rights = useSelector((s) => s.core.user.i_user.rights ?? []);
  const posts = useSelector((s) => s.communications.posts);
  const fetching = useSelector((s) => s.communications.fetchingPosts);
  const error = useSelector((s) => s.communications.errorPosts);
  const submitting = useSelector((s) => s.communications.submittingMutation);
  const mutation = useSelector((s) => s.communications.mutation);

  const canManage = rights.includes(RIGHT_POST_MANAGE);
  const canPublish = rights.includes(RIGHT_POST_PUBLISH);
  const canDelete = rights.includes(RIGHT_POST_DELETE);

  const userName = user?.i_user?.other_names
    ? `${user.i_user.other_names} ${user.i_user.last_name || ''}`.trim()
    : (user?.i_user?.login_name || user?.login_name || 'User');

  const emptyDraft = { id: null, title: '', body: '', postType: 'ANNOUNCEMENT', files: [] };
  const [draft, setDraft] = useState(emptyDraft);
  const [composerOpen, setComposerOpen] = useState(false);
  const [template, setTemplate] = useState(null);
  const [templateUndo, setTemplateUndo] = useState(null);
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [pendingOnly, setPendingOnly] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const confirmed = useSelector((s) => s.core.confirmed);
  const prev = useRef();
  const fileInputRef = useRef(null);
  const titleRef = useRef(null);
  const pending = useRef(null);

  const focusUuid = match?.params?.post_uuid;
  const [singleView, setSingleView] = useState(false);
  const scrolledTo = useRef(null);

  const refetch = () => dispatch(fetchPosts(modulesManager, [`first: ${FEED_LIMIT}`]));
  const searchLabel = fmv('communications.filter.search', { count: FEED_LIMIT });
  useEffect(() => { refetch(); }, []);
  useEffect(() => {
    if (!focusUuid || fetching || !posts) return;
    if (posts.some((p) => p.uuid === focusUuid)) {
      if (scrolledTo.current === focusUuid) return;
      scrolledTo.current = focusUuid;
      setFilter('ALL');
      setSearch('');
      setTimeout(() => {
        const el = document.getElementById(`post-${focusUuid}`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 0);
    } else if (!singleView) {
      setSingleView(true);
      dispatch(fetchPosts(modulesManager, [`id: "${focusUuid}"`]));
    }
  }, [focusUuid, posts, fetching]); // eslint-disable-line react-hooks/exhaustive-deps
  const showAll = () => {
    setSingleView(false);
    history.push(`/${modulesManager.getRef(COMMS_ROUTE_FEED)}`);
    refetch();
  };
  useEffect(() => {
    if (prev.current && !submitting) { dispatch(journalize(mutation)); refetch(); }
  }, [submitting]);
  useEffect(() => { prev.current = submitting; });
  useEffect(() => {
    if (toDelete) {
      dispatch(coreConfirm(
        fm('communications.post.deleteDialog.title'),
        fmv('communications.post.deleteDialog.message', { title: toDelete.title }),
      ));
    }
  }, [toDelete]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (toDelete && confirmed) dispatch(deletePost(toDelete, fm('communications.post.delete')));
    if (confirmed !== null) setToDelete(null);
    return () => confirmed !== null && dispatch(clearConfirm(false));
  }, [confirmed]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const intent = pending.current;
    if (!intent || fetching) return;
    const list = posts || [];
    const target = intent.id
      ? list.find((p) => p.id === intent.id)
      : list.filter((p) => p.title === intent.title)
        .sort((a, b) => parseDate(b.dateCreated) - parseDate(a.dateCreated))[0];
    if (!target) return;
    pending.current = null;
    (async () => {
      const files = intent.files || [];
      for (let i = 0; i < files.length; i += 1) {
        // eslint-disable-next-line no-await-in-loop
        await uploadPostAttachment({ postId: target.id, file: files[i] });
      }
      if (intent.publish && !target.isPublished) {
        dispatch(setPostPublished(target, true, fm('communications.post.publish')));
      } else if (files.length) {
        refetch();
      }
    })();
  }, [posts, fetching]); // eslint-disable-line react-hooks/exhaustive-deps

  const bodyLen = htmlToText(draft.body).length;
  const hasBody = bodyLen > 0 || /<img[\s>]/i.test(draft.body || '');
  const valid = draft.title.trim() && hasBody && bodyLen <= MAX_LEN;
  const blocker = () => {
    if (!draft.title.trim()) return fm('communications.composer.needTitle');
    if (!canPublish) return null;
    if (!hasBody) return fm('communications.composer.needMessage');
    if (bodyLen > MAX_LEN) return fmv('communications.composer.tooLong', { max: MAX_LEN });
    return null;
  };
  const resetDraft = () => {
    setDraft(emptyDraft);
    setComposerOpen(false);
    setTemplate(null);
    setTemplateUndo(null);
  };
  const hasDraft = !!(draft.title.trim() || hasBody || (draft.files || []).length);
  const open = composerOpen || !!draft.id;
  const openComposer = () => {
    setComposerOpen(true);
    setTimeout(() => titleRef.current?.focus(), 0);
  };
  const applyTemplate = (t) => {
    if (!t) {
      setTemplate(null);
      setTemplateUndo(null);
      return;
    }
    setTemplateUndo({ title: draft.title, body: draft.body });
    setTemplate(t);
    setDraft((d) => ({
      ...d,
      title: d.title.trim() ? d.title : (t.subject || t.name || ''),
      body: htmlToText(d.body || '').length ? d.body : (t.body || ''),
    }));
  };
  const undoTemplate = () => {
    setDraft((d) => ({ ...d, title: templateUndo.title, body: templateUndo.body }));
    setTemplate(null);
    setTemplateUndo(null);
  };

  const uploadInlineImage = async (file) => {
    const res = await uploadPostInlineImage({ file });
    if (res && res.success && res.id) return postAttachmentUrl({ uuid: res.id }, true);
    return null;
  };

  const saveDraft = () => {
    if (!draft.title.trim()) return;
    const files = draft.files || [];
    if (files.length) pending.current = { id: draft.id, title: draft.title.trim(), publish: false, files };
    dispatch(savePost(draft, fm('communications.post.saveDraft.label')));
    resetDraft();
  };
  const publish = () => {
    if (!valid) return;
    pending.current = {
      id: draft.id, title: draft.title.trim(), publish: true, files: draft.files || [],
    };
    dispatch(savePost(draft, fm('communications.post.add')));
    resetDraft();
  };
  const editingAttachments = draft.id ? ((posts || []).find((p) => p.id === draft.id)?.attachments || []) : [];
  const startEdit = (p) => {
    setDraft({
      id: p.id, title: p.title || '', body: p.body || '', postType: p.postType, isPinned: p.isPinned, files: [],
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const addFiles = (list) => {
    const picked = Array.from(list || []);
    if (picked.length) setDraft((d) => ({ ...d, files: [...(d.files || []), ...picked] }));
  };
  const removeStaged = (idx) => setDraft((d) => ({ ...d, files: (d.files || []).filter((_, i) => i !== idx) }));
  const togglePin = (p) => dispatch(setPostPinned(
    p, !p.isPinned, fm(p.isPinned ? 'communications.post.unpin.label' : 'communications.post.pin.label'),
  ));
  const togglePublished = (p) => dispatch(setPostPublished(
    p, !p.isPublished, fm(p.isPublished ? 'communications.post.unpublish' : 'communications.post.publish'),
  ));
  const del = (p) => setToDelete(p);
  const delAttachment = (att) => dispatch(deletePostAttachment({ id: att.uuid }, fm('communications.attachment.delete')));
  const submitForApproval = (p) => dispatch(submitPostForApproval(p.id, fm('communications.post.submitForApproval')));

  const awaiting = (posts || []).filter((p) => postState(p) === 'pending').length;

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (posts || []).filter((p) => {
      if (filter !== 'ALL' && p.postType !== filter) return false;
      if (pendingOnly && postState(p) !== 'pending') return false;
      if (q && !(`${p.title} ${htmlToText(p.body)}`.toLowerCase().includes(q))) return false;
      return true;
    });
  }, [posts, filter, search, pendingOnly]);
  const pinned = visible.filter((p) => p.isPinned);
  const recent = visible.filter((p) => !p.isPinned);

  const cardCtx = {
    classes, fm, fmv, canManage, canPublish, canDelete, onPin: togglePin, onPublish: togglePublished,
    onEdit: startEdit, onDelete: del, onSubmitForApproval: submitForApproval,
    focusUuid,
  };

  return (
    <div className={classes.page}>
      <Helmet title={fm('communications.feed.page.title')} />

      <div className={classes.header}>
        <div className={classes.headerText}>
          <h1 className={classes.h1}>{fm('communications.feed.page.title')}</h1>
          <p className={classes.subtitle}>{fm('communications.feed.subtitle')}</p>
        </div>
        {(awaiting > 0 || pendingOnly) && (
          <Button
            className={classes.headerAction}
            color="primary"
            variant={pendingOnly ? 'contained' : 'outlined'}
            onClick={() => setPendingOnly((v) => !v)}
            aria-pressed={pendingOnly}
          >
            {fmv('communications.feed.awaitingApproval', { count: awaiting })}
          </Button>
        )}
      </div>

      {canManage && !open && (
        <Paper className={`${classes.paper} ${classes.composer}`}>
          <div className={classes.item}>
            <button type="button" className={classes.composerPrompt} onClick={openComposer}>
              {fm(hasDraft ? 'communications.composer.continue' : 'communications.composer.prompt')}
            </button>
          </div>
        </Paper>
      )}

      {canManage && open && (
        <Paper className={`${classes.paper} ${classes.composer}`}>
          <Grid container className={classes.tableTitle} justifyContent="space-between" alignItems="center">
            <Grid item><Typography>{fm('communications.composer.title')}</Typography></Grid>
            <Grid item><Typography variant="caption">{fmv('communications.composer.postingAs', { name: userName })}</Typography></Grid>
          </Grid>
          <Divider />
          <Grid container className={classes.item}>
            <Grid item xs={12} md={4} className={classes.item}>
              <TemplatePicker value={template} label={fm('communications.composer.fromTemplate')} onChange={applyTemplate} />
              {templateUndo && (
                <div className={classes.templateNote}>
                  {fm('communications.composer.templateApplied')}
                  {' · '}
                  <button type="button" className={classes.linkBtn} onClick={undoTemplate}>{fm('communications.composer.undo')}</button>
                </div>
              )}
            </Grid>
            <Grid item xs={12} md={5} className={classes.item}>
              <TextInput
                module={MODULE_NAME}
                label="communications.post.title"
                required
                inputRef={titleRef}
                value={draft.title}
                placeholder={fm('communications.composer.titlePlaceholder')}
                onChange={(v) => setDraft((d) => ({ ...d, title: v }))}
              />
            </Grid>
            <Grid item xs={12} md={3} className={classes.item}>
              <PostTypePicker
                withLabel
                required
                value={draft.postType}
                onChange={(v) => setDraft((d) => ({ ...d, postType: v || 'ANNOUNCEMENT' }))}
              />
            </Grid>
            <Grid item xs={12} className={classes.item}>
              <span className={classes.fieldCaption}>{fm('communications.post.body')}</span>
              <RichTextEditor
                value={draft.body}
                onChange={(html) => setDraft((d) => ({ ...d, body: html }))}
                onImageUpload={uploadInlineImage}
                placeholder={fm('communications.composer.messagePlaceholder')}
                ariaLabel={fm('communications.post.body')}
                fm={fm}
              />
              {bodyLen >= MAX_LEN * 0.8 && (
                <div style={{ textAlign: 'right', marginTop: 6 }}>
                  <span className={`${classes.counter} ${bodyLen > MAX_LEN ? classes.counterOver : ''}`}>
                    {bodyLen}
                    {' / '}
                    {MAX_LEN}
                  </span>
                </div>
              )}
            </Grid>
            <Grid item xs={12} className={classes.item}>
              <span className={classes.fieldCaption}>{fm('communications.composer.attachments')}</span>
              <input
                ref={fileInputRef} type="file" multiple style={{ display: 'none' }}
                onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }}
              />
              <Button startIcon={<AttachFileOutlined />} onClick={() => fileInputRef.current?.click()}>
                {fm('communications.composer.attachFiles')}
              </Button>
              {editingAttachments.length > 0 && (
                <div className={classes.staged}>
                  {editingAttachments.map((a) => (
                    <AttachmentCard key={a.uuid || a.id} classes={classes} fm={fm} att={a} onDelete={delAttachment} />
                  ))}
                </div>
              )}
              {(draft.files || []).length > 0 && (
                <div className={classes.staged}>
                  {draft.files.map((f, idx) => {
                    const kind = fileKind(f.name, f.type);
                    return (
                      <div className={classes.attachCard} key={`${f.name}-${idx}`}>
                        <span className={classes.attachBadge}>{kind}</span>
                        <div className={classes.attachInfo}>
                          <div className={classes.attachName} title={f.name}>{f.name}</div>
                          <div className={classes.attachSub}>{[formatBytes(f.size), kind].filter(Boolean).join(' · ')}</div>
                        </div>
                        <div className={classes.attachActions}>
                          <Tooltip title={fm('communications.attachment.remove')}>
                            <IconButton size="small" className={classes.delHover} onClick={() => removeStaged(idx)} aria-label={fm('communications.attachment.remove')}>
                              <Close fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Grid>
          </Grid>
          <Divider />
          <div className={`${classes.item} ${classes.composerFooter}`}>
            {blocker() && <span className={classes.footerHint} role="status">{blocker()}</span>}
            {draft.id && <span className={classes.footerHint}>{fm('communications.composer.editingBanner')}</span>}
            <Button onClick={draft.id ? resetDraft : () => setComposerOpen(false)}>
              {fm(draft.id ? 'communications.composer.cancelEdit' : 'communications.composer.close')}
            </Button>
            <Button onClick={saveDraft} disabled={!draft.title.trim()}>
              {fm('communications.composer.saveDraft')}
            </Button>
            {canPublish && (
              <Button
                variant="contained"
                color="primary"
                onClick={publish}
                disabled={!valid || submitting}
                startIcon={submitting ? <CircularProgress size={16} color="inherit" /> : <Send />}
              >
                {fm('communications.post.publish')}
              </Button>
            )}
          </div>
        </Paper>
      )}

      <SearcherPane
        module={MODULE_NAME}
        reset={() => { setFilter('ALL'); setSearch(''); }}
        refresh={refetch}
        filterPane={(
          <Grid container className={classes.filterForm}>
            <Grid item xs={3} className={classes.filterItem}>
              <PostTypePicker
                withLabel
                withNull
                nullLabel="communications.filter.all"
                value={filter === 'ALL' ? null : filter}
                onChange={(v) => setFilter(v || 'ALL')}
              />
            </Grid>
            <Grid item xs={6} className={classes.filterItem}>
              <TextField
                fullWidth
                label={searchLabel}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                InputLabelProps={{ className: classes.filterLabel }}
              />
            </Grid>
          </Grid>
        )}
      />

      <ProgressOrError progress={fetching} error={error} />

      {!fetching && !error && (
        <div className={classes.feedList}>
          {singleView && (
            <Paper className={`${classes.paper} ${classes.item} ${classes.singleBar}`}>
              <Typography variant="body2">{fm('communications.feed.singlePost')}</Typography>
              <Button color="primary" onClick={showAll}>{fm('communications.feed.showAll')}</Button>
            </Paper>
          )}
          {pinned.length > 0 && (
            <>
              <div className={classes.sectionHead}><FlagOutlined style={{ fontSize: 15 }} />{fm('communications.section.pinned')}</div>
              {pinned.map((p) => <PostCard key={p.id} ctx={cardCtx} post={p} />)}
            </>
          )}
          {recent.length > 0 && (
            <>
              {pinned.length > 0 && (
                <div className={classes.sectionHead}><ScheduleOutlined style={{ fontSize: 15 }} />{fm('communications.section.recent')}</div>
              )}
              {recent.map((p) => <PostCard key={p.id} ctx={cardCtx} post={p} />)}
            </>
          )}
          {visible.length === 0 && <Paper className={`${classes.paper} ${classes.empty}`}>{fm('communications.empty')}</Paper>}
        </div>
      )}
    </div>
  );
}

export default FeedPage;
