import { useState, useMemo, useEffect } from 'react';
import ReactQuill from 'react-quill';
import { MediaForm } from './CreateMedia';
import 'react-quill/dist/quill.snow.css';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase';
import {
    collection,
    addDoc,
    doc,
    getDoc,
    serverTimestamp,
    updateDoc,
} from 'firebase/firestore';
import { useNavigate, useParams } from 'react-router-dom';
import {
    sanitizeArticleHtml,
    isQuillContentEmpty,
    htmlToBodyParagraphs,
    stripHtmlToPlain,
} from '../utils/sanitizeHtml';

const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

const LOGIN_TO_CONTRIBUTE_MSG = 'Please log in to contribute.';
const GUEST_CREATE_ALERT_KEY = 'nipipaak-create-post-guest-alert';

function collectionForType(type) {
    if (type === 'blog') return 'blogs';
    if (type === 'news') return 'news';
    return 'songs';
}

export default function CreatePost() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const { type: editType, id: editId } = useParams();
    const isEdit = Boolean(editType && editId);

    const [title, setTitle] = useState('');
    const [excerpt, setExcerpt] = useState('');
    const [author, setAuthor] = useState('');
    const [type, setType] = useState('blog');
    const [lyricsText, setLyricsText] = useState('');
    const [articleHtml, setArticleHtml] = useState('');
    const [image, setImage] = useState('');
    const [loading, setLoading] = useState(false);
    const [loadingDoc, setLoadingDoc] = useState(isEdit);
    const [error, setError] = useState('');
    const [savedSlug, setSavedSlug] = useState('');

    const quillModules = useMemo(
        () => ({
            toolbar: [
                [{ header: [1, 2, 3, false] }],
                ['bold', 'italic', 'underline', 'strike'],
                ['blockquote', 'code-block'],
                [{ list: 'ordered' }, { list: 'bullet' }],
                ['link'],
                ['clean'],
            ],
        }),
        [],
    );

    const quillFormats = [
        'header',
        'bold',
        'italic',
        'underline',
        'strike',
        'blockquote',
        'code-block',
        'list',
        'bullet',
        'link',
    ];

    useEffect(() => {
        if (user) {
            try {
                sessionStorage.removeItem(GUEST_CREATE_ALERT_KEY);
            } catch {
                /* ignore */
            }
            return;
        }
        try {
            if (!sessionStorage.getItem(GUEST_CREATE_ALERT_KEY)) {
                sessionStorage.setItem(GUEST_CREATE_ALERT_KEY, '1');
                window.alert(LOGIN_TO_CONTRIBUTE_MSG);
            }
        } catch {
            window.alert(LOGIN_TO_CONTRIBUTE_MSG);
        }
        navigate('/login', { replace: true });
    }, [user, navigate]);

    useEffect(() => {
        if (!isEdit || !user) return;

        let cancelled = false;

        async function loadForEdit() {
            setLoadingDoc(true);
            setError('');

            try {
                const contentType = editType;
                if (!['blog', 'news', 'song'].includes(contentType)) {
                    navigate('/create-post', { replace: true });
                    return;
                }

                const col = collectionForType(contentType);
                const snap = await getDoc(doc(db, col, editId));
                if (!snap.exists()) {
                    navigate(contentType === 'song' ? '/media' : '/blog', {
                        replace: true,
                    });
                    return;
                }

                const data = snap.data();
                if (data.uid !== user.uid) {
                    setError('You can only edit your own posts.');
                    navigate(-1);
                    return;
                }

                if (cancelled) return;

                setType(contentType);
                setTitle(data.title || '');
                setSavedSlug(data.slug || '');

                if (contentType === 'song') {
                    setAuthor(data.artist || '');
                    setLyricsText(
                        Array.isArray(data.lyrics)
                            ? data.lyrics.join('\n')
                            : String(data.lyrics ?? ''),
                    );
                } else {
                    setAuthor(data.author || '');
                    setExcerpt(data.excerpt || '');
                    setImage(data.image || '');
                    setArticleHtml(data.bodyHtml || '');
                }
            } catch (err) {
                console.error(err);
                if (!cancelled) {
                    setError('Failed to load post for editing.');
                }
            } finally {
                if (!cancelled) setLoadingDoc(false);
            }
        }

        loadForEdit();

        return () => {
            cancelled = true;
        };
    }, [isEdit, editType, editId, user, navigate]);

    if (!user) {
        return null;
    }

    if (loadingDoc) {
        return (
            <main className="min-h-screen pt-[80px] lg:pt-[115px] bg-gray-50 pb-20 flex items-center justify-center">
                <p className="font-mono text-sm text-muted">Loading…</p>
            </main>
        );
    }

    const generateSlug = (text) => {
        return text
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/(^-|-$)+/g, '');
    };

    const handleImageUpload = () => {
        if (!window.cloudinary) return alert('Widget not loaded');

        window.cloudinary.openUploadWidget(
            {
                cloudName: CLOUD_NAME,
                uploadPreset: UPLOAD_PRESET,
                clientAllowedFormats: ['webp', 'jpg', 'png'],
                resourceType: 'image',
                multiple: false,
            },
            (err, result) => {
                if (!err && result.event === 'success') {
                    setImage(result.info.secure_url);
                }
            },
        );
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        try {
            const slug = isEdit ? savedSlug : generateSlug(title);

            if (type === 'song') {
                const lyricsArray = lyricsText.split(/\r?\n/);
                if (!lyricsArray.some((l) => l.trim().length > 0)) {
                    setError('Please add lyrics.');
                    setLoading(false);
                    return;
                }

                const songFields = {
                    title,
                    artist: author.trim(),
                    lyrics: lyricsArray,
                    updatedAt: serverTimestamp(),
                };

                if (isEdit) {
                    await updateDoc(doc(db, 'songs', editId), songFields);
                    navigate(slug ? `/media/${slug}` : '/media');
                } else {
                    await addDoc(collection(db, 'songs'), {
                        ...songFields,
                        slug,
                        uid: user.uid,
                        date: new Date().toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                        }),
                        createdAt: serverTimestamp(),
                        likes: 0,
                        likedBy: [],
                    });
                    navigate('/media');
                }
            } else {
                if (isQuillContentEmpty(articleHtml)) {
                    setError('Please write the article body.');
                    setLoading(false);
                    return;
                }

                const safeHtml = sanitizeArticleHtml(articleHtml);
                let bodyFromHtml = htmlToBodyParagraphs(safeHtml);
                if (!bodyFromHtml.length) {
                    const plain = stripHtmlToPlain(safeHtml);
                    if (plain) bodyFromHtml = [plain];
                }

                const plainForRead = stripHtmlToPlain(safeHtml);
                const col = type === 'blog' ? 'blogs' : 'news';
                const postFields = {
                    title,
                    excerpt: excerpt || title.substring(0, 100),
                    type,
                    bodyHtml: safeHtml,
                    body: bodyFromHtml,
                    image: image || null,
                    author: author.trim(),
                    readTime: `${Math.max(1, Math.ceil(plainForRead.length / 1000))} min`,
                    updatedAt: serverTimestamp(),
                };

                if (isEdit) {
                    await updateDoc(doc(db, col, editId), postFields);
                    const path =
                        type === 'news'
                            ? `/news/${slug}`
                            : `/blog/${slug}`;
                    navigate(path);
                } else {
                    await addDoc(collection(db, col), {
                        ...postFields,
                        slug,
                        uid: user.uid,
                        date: new Date().toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                        }),
                        createdAt: serverTimestamp(),
                    });
                    navigate(type === 'blog' ? '/blog' : '/news');
                }
            }
        } catch (err) {
            console.error(err);
            setError(
                `Failed to ${isEdit ? 'update' : 'create'} entry. ${err.message}`,
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="min-h-screen pt-[80px] lg:pt-[115px] bg-gray-50 pb-20">
            <div className="max-w-4xl mx-auto px-5">
                <h1
                    className="text-4xl font-bold mb-2"
                    style={{ fontFamily: "'Playfair Display', serif" }}
                >
                    {isEdit ? 'Edit & Save' : 'Create & Publish'}
                </h1>

                {!isEdit && (
                    <div className="p-2 mb-2 md:w-1/2">
                        <label htmlFor="publish-as" className="block text-sm font-medium text-gray-700 mb-2">
                            Publish As
                        </label>
                        <select
                            id="publish-as"
                            value={type}
                            disabled={loading}
                            onChange={(e) => {
                                setError('');
                                setType(e.target.value);
                            }}
                            className="w-full min-h-11 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                        >
                            <option value="blog">Blogs/Articles</option>
                            <option value="news">News Update</option>
                            {/* <option value="song">Song</option> */}
                            <option value="media">Media</option>
                        </select>
                    </div>
                )}

                {type === 'media' ? <MediaForm /> : (
                <form
                    onSubmit={handleSubmit}
                    className="p-2 rounded-2xl shadow-sm flex flex-col gap-6"
                >
                    {error && <p role="alert" className="text-red-700">{error}</p>}

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            {type === 'song' ? 'Song Title' : 'Title'}
                        </label>
                        <input
                            type="text"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            required
                            className="w-full px-3 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-lg font-medium"
                            placeholder={type === 'song' ? '...' : '... '}
                        />
                    </div>

                    {type !== 'song' && (
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Limlak
                            </label>
                            <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                                {image ? (
                                    <div className="w-full sm:w-72 h-44 sm:h-48 rounded-lg border border-gray-200 bg-zinc-100 overflow-hidden flex items-center justify-center shrink-0">
                                        <img
                                            src={image}
                                            alt="Preview"
                                            className="max-w-full max-h-full w-auto h-full object-contain"
                                        />
                                    </div>
                                ) : null}
                                <button
                                    type="button"
                                    onClick={handleImageUpload}
                                    className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium rounded-lg transition-colors border border-gray-300 w-fit"
                                >
                                    {image ? 'Change Image' : 'Lim upload na'}
                                </button>
                            </div>
                        </div>
                    )}

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            {type === 'song' ? 'Lyrics' : 'Body'}
                        </label>
                        {type === 'song' ? (
                            <textarea
                                value={lyricsText}
                                onChange={(e) => setLyricsText(e.target.value)}
                                required
                                rows={16}
                                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none font-mono text-sm leading-relaxed"
                                placeholder=".."
                            />
                        ) : (
                            <div className="rich-editor border border-gray-300 rounded-lg overflow-hidden bg-white">
                                <ReactQuill
                                    theme="snow"
                                    value={articleHtml}
                                    onChange={setArticleHtml}
                                    modules={quillModules}
                                    formats={quillFormats}
                                    placeholder="Write your story..."
                                    className="bg-white"
                                />
                            </div>
                        )}
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Lai Gelh{' '}
                            <span className="text-gray-400 font-normal">
                                (optional)
                            </span>
                        </label>
                        <input
                            type="text"
                            value={author}
                            onChange={(e) => setAuthor(e.target.value)}
                            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                        />
                    </div>

                    <div className="pt-4 border-t items-center justify-center border-gray-100 flex border">
                        <button
                            type="submit"
                            disabled={loading}
                            className={`text-white font-bold py-2 px-6 rounded-lg border border-inkshadow-md transition-all duration-300 disabled:opacity-70 ${
                                type === 'song'
                                    ? 'bg-green-300 hover:bg-green-700'
                                    : 'bg-ink hover:bg-black'
                            }`}
                        >
                            {loading
                                ? isEdit
                                    ? 'Saving...'
                                    : 'Publishing...'
                                : isEdit
                                  ? 'Save changes'
                                  : 'Publish'}
                        </button>
                    </div>
                </form>
                )}
            </div>
        </main>
    );
}
