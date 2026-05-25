"use client";

import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  ImageIcon,
  Italic,
  LinkIcon,
  List,
  ListOrdered,
  Palette,
  Plus,
  Redo2,
  Save,
  Trash2,
  Type,
  Underline,
  Undo2
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Figure, Guide } from "@/lib/types";
import { addGuideImages, createGuide, deleteFigure, deleteGuide, updateGuide } from "../actions";

type GuideRow = Guide & {
  figures: Figure[];
};

type CategoryKey = "resumo" | "personagens" | "historia";

type EtapaItem = { id: string; number: number; initContent: string };

type Props = {
  guides: GuideRow[];
  selectedGuide: GuideRow | null;
  isAdmin: boolean;
  saved: boolean;
  imageSaved: boolean;
  storageUrl: string;
};

const textCategories: Array<{ key: CategoryKey; title: string; field: keyof Guide }> = [
  { key: "resumo", title: "Resumo", field: "resumo_content" },
  { key: "personagens", title: "Personagens", field: "personagens_content" }
];

const allCategories: Array<{ key: CategoryKey; title: string }> = [
  { key: "resumo", title: "Resumo" },
  { key: "personagens", title: "Personagens" },
  { key: "historia", title: "História" }
];

function runCommand(command: string, value?: string) {
  document.execCommand(command, false, value);
}

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function proxiedImageUrl(url: string) {
  return `/api/image-proxy?url=${encodeURIComponent(url)}`;
}

export function GuideRichEditor({ guides, selectedGuide, isAdmin, saved, imageSaved, storageUrl }: Props) {
  const saveFormRef = useRef<HTMLFormElement>(null);
  const editorRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const hiddenInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const imageUrlInputRef = useRef<HTMLInputElement>(null);
  const initializedEditors = useRef<Set<string>>(new Set());
  const [activeEditor, setActiveEditor] = useState<string>("resumo");
  const [etapas, setEtapas] = useState<EtapaItem[]>([]);
  const [etapaCounter, setEtapaCounter] = useState(1);
  const [guideSearch, setGuideSearch] = useState("");
  const isEditing = Boolean(selectedGuide);

  // Initialize fixed category editors and parse saved etapas when guide changes
  useEffect(() => {
    const guideKey = selectedGuide?.id ?? "new";
    for (const category of textCategories) {
      const editor = editorRefs.current[category.key];
      if (!editor) continue;
      const dbContent = (selectedGuide?.[category.field] as string | null) ?? "";
      const draft = sessionStorage.getItem(`guide-draft-${guideKey}-${category.key}`);
      const initial = draft !== null ? draft : dbContent;
      editor.innerHTML = initial;
      const input = hiddenInputRefs.current[category.key];
      if (input) input.value = initial;
    }

    // Restore etapas from sessionStorage draft or from DB
    const draftListRaw = sessionStorage.getItem(`guide-draft-etapas-list-${guideKey}`);
    let newEtapas: EtapaItem[] = [];
    if (draftListRaw) {
      try {
        const parsed: Array<{ id: string; number: number }> = JSON.parse(draftListRaw);
        newEtapas = parsed.map((e) => ({
          id: e.id,
          number: e.number,
          initContent: sessionStorage.getItem(`guide-draft-${guideKey}-${e.id}`) ?? ""
        }));
      } catch {}
    } else if (selectedGuide?.etapas_content) {
      try {
        const parsed: Array<{ id: string; number: number; content: string }> = JSON.parse(selectedGuide.etapas_content);
        newEtapas = parsed.map((e) => ({ id: e.id, number: e.number, initContent: e.content ?? "" }));
      } catch {}
    }
    setEtapas(newEtapas);
    const maxNumber = newEtapas.length > 0 ? Math.max(...newEtapas.map((e) => e.number)) : 0;
    setEtapaCounter(maxNumber + 1);
    initializedEditors.current.clear();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedGuide?.id]);

  // Initialize etapa editors after they mount and persist the list to sessionStorage
  useEffect(() => {
    const guideKey = selectedGuide?.id ?? "new";
    for (const etapa of etapas) {
      if (initializedEditors.current.has(etapa.id)) continue;
      const editor = editorRefs.current[etapa.id];
      if (!editor) continue;
      editor.innerHTML = etapa.initContent;
      initializedEditors.current.add(etapa.id);
    }
    sessionStorage.setItem(
      `guide-draft-etapas-list-${guideKey}`,
      JSON.stringify(etapas.map((e) => ({ id: e.id, number: e.number })))
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etapas]);
  const filteredGuides = useMemo(() => {
    const query = guideSearch.trim().toLowerCase();
    return query ? guides.filter((guide) => guide.title.toLowerCase().includes(query)) : guides;
  }, [guideSearch, guides]);

  const handleFormAction = async (formData: FormData) => {
    const guideKey = selectedGuide?.id ?? "new";
    for (const category of textCategories) {
      formData.set(`${category.key}_content`, editorRefs.current[category.key]?.innerHTML ?? "");
    }
    const etapasData = etapas.map((etapa) => ({
      id: etapa.id,
      number: etapa.number,
      content: editorRefs.current[etapa.id]?.innerHTML ?? ""
    }));
    formData.set("etapas_content", JSON.stringify(etapasData));
    // Clear all drafts after save
    for (const category of textCategories) {
      sessionStorage.removeItem(`guide-draft-${guideKey}-${category.key}`);
    }
    for (const etapa of etapas) {
      sessionStorage.removeItem(`guide-draft-${guideKey}-${etapa.id}`);
    }
    sessionStorage.removeItem(`guide-draft-etapas-list-${guideKey}`);
    await saveAction(formData);
  };

  function syncContent(key: string) {
    const guideKey = selectedGuide?.id ?? "new";
    const html = editorRefs.current[key]?.innerHTML ?? "";
    const input = hiddenInputRefs.current[key];
    if (input) input.value = html;
    sessionStorage.setItem(`guide-draft-${guideKey}-${key}`, html);
  }

  function changeGuide(id: string) {
    window.location.href = id === "new" ? "/admin/editor?guide=new" : `/admin/editor?guide=${id}`;
  }

  function addEtapa() {
    const id = `etapa-${Date.now()}`;
    setEtapas((prev) => [...prev, { id, number: etapaCounter, initContent: "" }]);
    setEtapaCounter((prev) => prev + 1);
  }

  function removeEtapa(id: string) {
    const guideKey = selectedGuide?.id ?? "new";
    sessionStorage.removeItem(`guide-draft-${guideKey}-${id}`);
    delete editorRefs.current[id];
    setEtapas((prev) => prev.filter((e) => e.id !== id));
  }

  function commandForActiveEditor(command: string, value?: string) {
    editorRefs.current[activeEditor]?.focus();
    runCommand(command, value);
    syncContent(activeEditor);
  }

  function insertLink() {
    const url = window.prompt("Cole o link");
    if (url) {
      commandForActiveEditor("createLink", url);
    }
  }

  function insertPromptImage() {
    const url = window.prompt("Cole o link da imagem");
    if (url) {
      commandForActiveEditor("insertHTML", `<img src="${escapeHtml(proxiedImageUrl(url))}" alt="Imagem da historia">`);
    }
  }

  function insertImageUrlFromField() {
    const url = imageUrlInputRef.current?.value.trim();

    if (!url) {
      return;
    }

    commandForActiveEditor("insertHTML", `<img src="${escapeHtml(proxiedImageUrl(url))}" alt="Imagem da historia">`);
  }

  function publicFigureUrl(path: string) {
    if (/^https?:\/\//.test(path)) {
      return proxiedImageUrl(path);
    }

    const encodedPath = path
      .split("/")
      .map((part) => encodeURIComponent(part))
      .join("/");

    return `${storageUrl}/storage/v1/object/public/figures/${encodedPath}`;
  }

  function insertSavedImage(path: string, caption?: string | null, category?: string | null) {
    const targetCategory = !category ? activeEditor : category;
    const imageUrl = publicFigureUrl(path);
    const altText = caption ? escapeHtml(caption) : "Imagem da historia";
    editorRefs.current[targetCategory]?.focus();
    runCommand("insertHTML", `<img src="${escapeHtml(imageUrl)}" alt="${altText}">`);
    syncContent(targetCategory);
  }

  const saveAction = isEditing ? updateGuide : createGuide;

  return (
    <div className="editor-layout">
      <aside className="guide-picker admin-card">
        <h2>Historias</h2>
        <label className="form-row" htmlFor="guide-search">
          <div className="search-control">
            <input
              id="guide-search"
              type="search"
              value={guideSearch}
              onChange={(event) => setGuideSearch(event.target.value)}
              placeholder="Buscar historia pelo nome"
            />
            {guideSearch ? (
              <button className="search-clear" type="button" aria-label="Limpar busca" onClick={() => setGuideSearch("")}>
                X
              </button>
            ) : null}
          </div>
        </label>
        <label className="form-row" htmlFor="guide-picker">
          <select id="guide-picker" value={selectedGuide?.id ?? "new"} onChange={(event) => changeGuide(event.target.value)}>
            <option value="new">Criar nova historia personalizada</option>
            {filteredGuides.map((guide) => (
              <option key={guide.id} value={guide.id}>
                {guide.title}
              </option>
            ))}
          </select>
        </label>
      </aside>

      <section className="admin-card document-editor-card">
        <h2>{isEditing ? "Editar historia" : "Criar historia"}</h2>
        <form ref={saveFormRef} action={handleFormAction} className="form-grid">
          <input name="return_to" type="hidden" value="/admin/editor" />
          {selectedGuide ? <input name="id" type="hidden" value={selectedGuide.id} /> : null}

          <div className="editor-meta-grid">
            <div className="form-row">
              <label htmlFor="title">{isEditing ? "Nome da historia" : "Nome da nova historia"}</label>
              <input
                id="title"
                name="title"
                defaultValue={selectedGuide?.title ?? ""}
                placeholder="Digite o nome que aparecera em HISTORIAS"
                required
              />
            </div>
          </div>

          <div className="editor-toolbar" aria-label="Ferramentas do editor">
            <button type="button" className="icon-button secondary-icon" title="Desfazer" onClick={() => commandForActiveEditor("undo")}>
              <Undo2 size={17} />
            </button>
            <button type="button" className="icon-button secondary-icon" title="Refazer" onClick={() => commandForActiveEditor("redo")}>
              <Redo2 size={17} />
            </button>
            <select title="Estilo" onChange={(event) => commandForActiveEditor("formatBlock", event.target.value)} defaultValue="p">
              <option value="p">Texto</option>
              <option value="h1">Titulo 1</option>
              <option value="h2">Titulo 2</option>
              <option value="h3">Titulo 3</option>
              <option value="blockquote">Citacao</option>
            </select>
            <select title="Fonte" onChange={(event) => commandForActiveEditor("fontName", event.target.value)} defaultValue="Arial">
              <option value="Arial">Arial</option>
              <option value="Georgia">Georgia</option>
              <option value="Times New Roman">Times</option>
              <option value="Verdana">Verdana</option>
              <option value="Courier New">Courier</option>
            </select>
            <select title="Tamanho" onChange={(event) => commandForActiveEditor("fontSize", event.target.value)} defaultValue="3">
              <option value="2">Pequeno</option>
              <option value="3">Normal</option>
              <option value="5">Grande</option>
              <option value="7">Enorme</option>
            </select>
            <button type="button" className="icon-button secondary-icon" title="Negrito" onClick={() => commandForActiveEditor("bold")}>
              <Bold size={17} />
            </button>
            <button type="button" className="icon-button secondary-icon" title="Italico" onClick={() => commandForActiveEditor("italic")}>
              <Italic size={17} />
            </button>
            <button type="button" className="icon-button secondary-icon" title="Sublinhado" onClick={() => commandForActiveEditor("underline")}>
              <Underline size={17} />
            </button>
            <button type="button" className="icon-button secondary-icon" title="Lista" onClick={() => commandForActiveEditor("insertUnorderedList")}>
              <List size={17} />
            </button>
            <button type="button" className="icon-button secondary-icon" title="Lista numerada" onClick={() => commandForActiveEditor("insertOrderedList")}>
              <ListOrdered size={17} />
            </button>
            <button type="button" className="icon-button secondary-icon" title="Alinhar esquerda" onClick={() => commandForActiveEditor("justifyLeft")}>
              <AlignLeft size={17} />
            </button>
            <button type="button" className="icon-button secondary-icon" title="Centralizar" onClick={() => commandForActiveEditor("justifyCenter")}>
              <AlignCenter size={17} />
            </button>
            <button type="button" className="icon-button secondary-icon" title="Alinhar direita" onClick={() => commandForActiveEditor("justifyRight")}>
              <AlignRight size={17} />
            </button>
            <label className="color-tool" title="Cor do texto">
              <Palette size={17} />
              <input type="color" onChange={(event) => commandForActiveEditor("foreColor", event.target.value)} />
            </label>
            <label className="color-tool" title="Cor de fundo">
              <Type size={17} />
              <input type="color" onChange={(event) => commandForActiveEditor("hiliteColor", event.target.value)} />
            </label>
            <button type="button" className="icon-button secondary-icon" title="Inserir link" onClick={insertLink}>
              <LinkIcon size={17} />
            </button>
            <button type="button" className="icon-button secondary-icon" title="Inserir imagem por link" onClick={insertPromptImage}>
              <ImageIcon size={17} />
            </button>
          </div>

          {textCategories.map((category) => {
            return (
              <section className="category-editor" key={category.key}>
                <h3>{category.title}</h3>
                <input
                  ref={(node) => {
                    hiddenInputRefs.current[category.key] = node;
                  }}
                  name={`${category.key}_content`}
                  type="hidden"
                  defaultValue=""
                />
                <div
                  ref={(node) => {
                    editorRefs.current[category.key] = node;
                  }}
                  className="rich-editor rich-editor--compact"
                  contentEditable
                  role="textbox"
                  aria-label={`Texto de ${category.title}`}
                  tabIndex={0}
                  suppressContentEditableWarning
                  onFocus={() => setActiveEditor(category.key)}
                  onInput={() => syncContent(category.key)}
                  onBlur={() => syncContent(category.key)}
                />
              </section>
            );
          })}

          {etapas.map((etapa) => (
            <section className="category-editor" key={etapa.id}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <h3 style={{ margin: 0 }}>Etapa {etapa.number}</h3>
                <button
                  type="button"
                  className="icon-button danger"
                  title={`Remover Etapa ${etapa.number}`}
                  onClick={() => removeEtapa(etapa.id)}
                >
                  <Trash2 size={16} />
                </button>
              </div>
              <div
                ref={(node) => { editorRefs.current[etapa.id] = node; }}
                className="rich-editor"
                contentEditable
                role="textbox"
                aria-label={`Texto de Etapa ${etapa.number}`}
                tabIndex={0}
                suppressContentEditableWarning
                onFocus={() => setActiveEditor(etapa.id)}
                onInput={() => syncContent(etapa.id)}
                onBlur={() => syncContent(etapa.id)}
              />
            </section>
          ))}

          <div className="add-etapa-row">
            <button type="button" className="button add-etapa-btn" onClick={addEtapa}>
              <Plus size={18} />
              Adicionar Etapa
            </button>
          </div>

          <section className="category-editor">
            <h3>Imagens iniciais</h3>
            <div className="draft-image-box">
              <div className="form-row">
                <label htmlFor="draft_image_category">Categoria das imagens</label>
                <select id="draft_image_category" name="draft_image_category" defaultValue="historia">
                  {allCategories.map((category) => (
                    <option key={category.key} value={category.key}>
                      {category.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-row">
                <label htmlFor="draft_figure_files">Upload de imagens</label>
                <input id="draft_figure_files" name="draft_figure_files" type="file" accept="image/*" multiple />
              </div>
              <div className="form-row">
                <label htmlFor="draft_figure_image_url">Imagem por link</label>
                <input id="draft_figure_image_url" name="draft_figure_image_url" placeholder="https://exemplo.com/imagem.jpg" />
              </div>
              <span className="field-hint">Ao criar ou salvar a historia, estas imagens serao anexadas na categoria escolhida.</span>
            </div>
          </section>

          <div className="editor-meta-grid compact">
            <label className="inline-actions published-toggle">
              <input name="published" type="checkbox" defaultChecked={selectedGuide?.published ?? true} />
              Historia publicada
            </label>
          </div>

          <div className="save-row">
            <button className="button" type="submit">
              <Save size={18} aria-hidden="true" />
              {isEditing ? "Salvar alteracoes" : "Criar historia"}
            </button>
            {saved ? <span className="save-notice">Alteracoes salvas com sucesso.</span> : null}
          </div>
        </form>

        {selectedGuide ? (
          <form action={addGuideImages} className="image-upload-panel form-grid">
            <input name="return_to" type="hidden" value={`/admin/editor?guide=${selectedGuide.id}`} />
            <input name="id" type="hidden" value={selectedGuide.id} />
            <h3>Adicionar imagem</h3>
            <div className="editor-meta-grid">
              <div className="form-row">
                <label htmlFor="image_category">Categoria da imagem</label>
                <select id="image_category" name="image_category" defaultValue={activeEditor}>
                  {allCategories.map((category) => (
                    <option key={category.key} value={category.key}>
                      {category.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-row">
                <label htmlFor="figure_files">Upload de imagem</label>
                <input id="figure_files" name="figure_files" type="file" accept="image/*" multiple />
              </div>
              <div className="form-row">
                <label htmlFor="figure_image_url">Imagem por link</label>
                <div className="image-url-row">
                  <input ref={imageUrlInputRef} id="figure_image_url" name="figure_image_url" placeholder="https://exemplo.com/imagem.jpg" />
                  <button className="button secondary" type="button" onClick={insertImageUrlFromField}>
                    Inserir no texto
                  </button>
                </div>
              </div>
            </div>
            <div className="form-row">
              <label htmlFor="new_figure_caption">Legenda da imagem</label>
              <input id="new_figure_caption" name="new_figure_caption" />
            </div>
            <div className="save-row">
              <button className="button" type="submit">
                Enviar imagem
              </button>
              {imageSaved ? <span className="save-notice">Imagem enviada com sucesso.</span> : null}
            </div>
          </form>
        ) : null}

        {selectedGuide && isAdmin ? (
          <form action={deleteGuide} className="delete-guide-form">
            <input name="return_to" type="hidden" value="/admin/editor" />
            <input name="id" type="hidden" value={selectedGuide.id} />
            <button className="button danger" type="submit">
              <Trash2 size={18} aria-hidden="true" />
              Remover esta historia
            </button>
          </form>
        ) : null}

        {selectedGuide?.figures?.length ? (
          <div className="admin-list attached-images">
            <h3>Imagens salvas na historia</h3>
            {allCategories.map((category) => {
              const categoryFigures = selectedGuide.figures.filter((figure) => (figure.category ?? "historia") === category.key);

              if (!categoryFigures.length) {
                return null;
              }

              return (
                <section className="attached-image-category" key={category.key}>
                  <h4>{category.title}</h4>
                  {categoryFigures.map((figure) => (
                    <div className="admin-item" key={figure.id}>
                      <div>
                        <img className="attached-image-preview" src={publicFigureUrl(figure.image_path)} alt={figure.caption ?? "Imagem salva"} />
                        <strong>{figure.caption ?? "Sem legenda"}</strong>
                        <p>{figure.image_path}</p>
                      </div>
                      <div className="inline-actions">
                        {figure.category !== undefined ? (
                          <button
                            className="button secondary"
                            type="button"
                            onClick={() => insertSavedImage(figure.image_path, figure.caption, (figure.category ?? "historia") as CategoryKey)}
                          >
                            Inserir no texto
                          </button>
                        ) : null}
                        {isAdmin ? (
                          <form action={deleteFigure}>
                            <input name="return_to" type="hidden" value={`/admin/editor?guide=${selectedGuide.id}`} />
                            <input name="id" type="hidden" value={figure.id} />
                            <input name="path" type="hidden" value={figure.image_path} />
                            <button className="button danger" type="submit">
                              <Trash2 size={18} aria-hidden="true" />
                              Remover imagem
                            </button>
                          </form>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </section>
              );
            })}
          </div>
        ) : null}
      </section>
    </div>
  );
}
