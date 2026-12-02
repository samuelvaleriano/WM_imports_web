import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiArrowLeft, FiImage, FiUploadCloud, FiX } from "react-icons/fi";
import { toast } from "react-toastify";
import { api } from "../../services/api.js";
import { uploadProductImage } from "../../services/adminService.js";
import styles from "./CreatePage.module.css";

const SIZES = ["P", "M", "G", "GG"];
const EMPTY_VARIATIONS = Object.fromEntries(SIZES.map((size) => [size, 0]));
const MAX_IMAGES = 8;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = ["image/png", "image/webp", "image/jpeg"];

function getErrorMessage(error, fallback) {
  const { detail } = error.response?.data || {};
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => item?.msg || item?.message || JSON.stringify(item))
      .join("; ");
  }
  if (detail && typeof detail === "object") {
    return detail.message || detail.msg || JSON.stringify(detail);
  }
  return error.message || fallback;
}

export default function CreatePage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    nome: "",
    preco: "",
    descricao: "",
    ativo: true,
    categoriaId: "",
    subcategoriaId: "",
    timeId: "",
  });
  const [variacoes, setVariacoes] = useState(EMPTY_VARIATIONS);
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [teams, setTeams] = useState([]);
  const [selectedImages, setSelectedImages] = useState([]);
  const previewUrls = useRef(new Set());
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [subcategoriesLoading, setSubcategoriesLoading] = useState(false);
  const [subcategoriesReady, setSubcategoriesReady] = useState(false);
  const [teamsLoading, setTeamsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const subcategoryRequired = subcategories.length > 0;

  useEffect(() => {
    let active = true;
    api.get("/admin/catalog/categories")
      .then(({ data }) => {
        if (active) setCategories(Array.isArray(data) ? data : data.categories || []);
      })
      .catch((error) => {
        console.error("Erro ao carregar categorias:", error);
        toast.error(getErrorMessage(error, "Não foi possível carregar as categorias."));
      })
      .finally(() => {
        if (active) setLoadingOptions(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!form.categoriaId) {
      return;
    }
    let active = true;
    api.get("/admin/catalog/subcategories", { params: { categoria_id: form.categoriaId } })
      .then(({ data }) => {
        if (active) {
          const options = Array.isArray(data) ? data : data.subcategories || [];
          setSubcategories(options);
          setSubcategoriesReady(true);
          if (options.length) setTeamsLoading(false);
        }
      })
      .catch((error) => {
        console.error("Erro ao carregar subcategorias:", error);
        toast.error(getErrorMessage(error, "Não foi possível carregar as subcategorias."));
        if (active) setTeamsLoading(false);
      })
      .finally(() => { if (active) setSubcategoriesLoading(false); });
    return () => { active = false; };
  }, [form.categoriaId]);

  useEffect(() => {
    if (
      !form.categoriaId ||
      !subcategoriesReady ||
      subcategoriesLoading ||
      (subcategoryRequired && !form.subcategoriaId)
    ) {
      return;
    }
    let active = true;
    const params = form.subcategoriaId
      ? { subcategoria_id: form.subcategoriaId }
      : {};
    api.get("/admin/catalog/teams", { params })
      .then(({ data }) => {
        if (active) setTeams(Array.isArray(data) ? data : data.teams || []);
      })
      .catch((error) => {
        console.error("Erro ao carregar times:", error);
        toast.error(getErrorMessage(error, "Não foi possível carregar os times."));
      })
      .finally(() => { if (active) setTeamsLoading(false); });
    return () => { active = false; };
  }, [
    form.categoriaId,
    form.subcategoriaId,
    subcategoriesReady,
    subcategoriesLoading,
    subcategoryRequired,
  ]);

  useEffect(() => () => {
    previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrls.current.clear();
  }, []);

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
  };

  const handleCategoryChange = (event) => {
    const { value } = event.target;
    setForm((current) => ({ ...current, categoriaId: value, subcategoriaId: "", timeId: "" }));
    setSubcategories([]);
    setSubcategoriesReady(false);
    setTeams([]);
    setSubcategoriesLoading(Boolean(value));
    setTeamsLoading(Boolean(value));
  };

  const handleSubcategoryChange = (event) => {
    const { value } = event.target;
    setForm((current) => ({ ...current, subcategoriaId: value, timeId: "" }));
    setTeams([]);
    setTeamsLoading(Boolean(value));
  };

  const handleFiles = (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length) return;

    if (selectedImages.length + files.length > MAX_IMAGES) {
      toast.error(`Selecione no máximo ${MAX_IMAGES} imagens.`);
      return;
    }
    if (files.some((selectedFile) => !ACCEPTED_IMAGE_TYPES.includes(selectedFile.type))) {
      toast.error("As imagens devem ser PNG, WEBP ou JPEG.");
      return;
    }
    if (files.some((selectedFile) => selectedFile.size > MAX_IMAGE_SIZE)) {
      toast.error("Cada imagem deve ter no máximo 5 MB.");
      return;
    }

    const additions = files.map((selectedFile) => {
      const preview = URL.createObjectURL(selectedFile);
      previewUrls.current.add(preview);
      return { file: selectedFile, preview };
    });
    setSelectedImages((current) => [...current, ...additions]);
  };

  const removeImage = (preview) => {
    URL.revokeObjectURL(preview);
    previewUrls.current.delete(preview);
    setSelectedImages((current) =>
      current.filter((image) => image.preview !== preview),
    );
  };

  const handleVariation = (size, value) => {
    setVariacoes((current) => ({ ...current, [size]: Math.max(0, Number(value) || 0) }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (
      !form.nome.trim() ||
      !form.preco ||
      !form.categoriaId ||
      !subcategoriesReady ||
      (subcategoryRequired && !form.subcategoriaId) ||
      !form.timeId ||
      !selectedImages.length
    ) {
      toast.error("Preencha os campos obrigatórios e envie ao menos uma imagem.");
      return;
    }
    setSaving(true);
    try {
      const imagens = await Promise.all(
        selectedImages.map(({ file: imageFile }) => uploadProductImage(imageFile)),
      );

      await api.post("/produtos/", {
        nome: form.nome.trim(),
        preco: Number(form.preco),
        descricao: form.descricao.trim(),
        ativo: form.ativo,
        time_id: Number(form.timeId),
        imagem_url: imagens[0],
        imagem_capa: imagens[0],
        imagens_galeria: imagens,
        variacoes: SIZES.map((tamanho) => ({
          tamanho,
          estoque: variacoes[tamanho],
        })),
      });
      toast.success("Produto cadastrado com sucesso.");
      navigate("/admin");
    } catch (error) {
      console.error("Erro ao cadastrar produto:", error);
      toast.error(getErrorMessage(error, error.message || "Não foi possível cadastrar o produto."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link to="/admin" className={styles.backLink}><FiArrowLeft /> Voltar ao painel</Link>
        <p className={styles.eyebrow}>PAINEL DO LOJISTA</p>
        <h1>Novo produto</h1>
        <p className={styles.subtitle}>Cadastre uma camisa, sua imagem e as quantidades disponíveis.</p>
      </header>
      <form className={styles.form} onSubmit={handleSubmit}>
        <section className={styles.card}>
          <h2>Informações do produto</h2>
          <div className={styles.grid}>
            <label>Nome *<input name="nome" value={form.nome} onChange={handleChange} placeholder="Ex.: Camisa Flamengo 2026" /></label>
            <label>Preço *<input name="preco" type="number" min="0" step="0.01" value={form.preco} onChange={handleChange} placeholder="199,90" /></label>
            <label className={styles.full}>Descrição<textarea name="descricao" value={form.descricao} onChange={handleChange} rows="4" placeholder="Descreva o produto" /></label>
          </div>
        </section>

        <section className={styles.card}>
          <h2>Classificação</h2>
          <div className={styles.grid}>
            <label>Categoria *<select name="categoriaId" value={form.categoriaId} onChange={handleCategoryChange} disabled={loadingOptions} required><option value="">Selecione</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.nome || item.name}</option>)}</select></label>
            <label>
              Subcategoria{subcategoryRequired ? " *" : ""}
              <select
                name="subcategoriaId"
                value={form.subcategoriaId}
                onChange={handleSubcategoryChange}
                disabled={!form.categoriaId || subcategoriesLoading || !subcategoriesReady || !subcategoryRequired}
                required={subcategoryRequired}
              >
                <option value="">
                  {subcategoriesLoading
                    ? "Carregando..."
                    : !subcategoriesReady
                      ? "Falha ao carregar"
                      : subcategoryRequired
                        ? "Selecione"
                        : "Não se aplica"}
                </option>
                {subcategories.map((item) => <option key={item.id} value={item.id}>{item.nome || item.name}</option>)}
              </select>
            </label>
            <label>
              Time *
              <select
                name="timeId"
                value={form.timeId}
                onChange={handleChange}
                disabled={!form.categoriaId || !subcategoriesReady || subcategoriesLoading || (subcategoryRequired && !form.subcategoriaId) || teamsLoading}
                required
              >
                <option value="">{teamsLoading ? "Carregando..." : "Selecione"}</option>
                {teams.map((item) => <option key={item.id} value={item.id}>{item.nome || item.name}</option>)}
              </select>
            </label>
            <label className={styles.checkbox}><input type="checkbox" name="ativo" checked={form.ativo} onChange={handleChange} /> Produto ativo</label>
          </div>
        </section>

        <section className={styles.card}>
          <h2>Imagens</h2>
          <label className={styles.dropzone}>
            <FiUploadCloud size={30} />
            <span>Selecione uma ou mais imagens</span>
            <small>PNG, WEBP ou JPEG · até {MAX_IMAGES} imagens · 5 MB cada</small>
            <input
              type="file"
              accept="image/png, image/webp, image/jpeg"
              multiple
              disabled={selectedImages.length >= MAX_IMAGES}
              onChange={handleFiles}
            />
          </label>
          {selectedImages.length ? (
            <div className={styles.imagePreviews} aria-label="Imagens selecionadas">
              {selectedImages.map(({ file: imageFile, preview }, index) => (
                <div className={styles.imagePreview} key={preview}>
                  <img src={preview} alt={`Pré-visualização ${index + 1}: ${imageFile.name}`} />
                  <span title={imageFile.name}>{imageFile.name}</span>
                  <button
                    type="button"
                    onClick={() => removeImage(preview)}
                    disabled={saving}
                    aria-label={`Remover ${imageFile.name}`}
                  >
                    <FiX size={15} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className={styles.emptyPreview}><FiImage size={28} />Pré-visualização</div>
          )}
        </section>

        <section className={styles.card}>
          <h2>Estoque por tamanho</h2>
          <div className={styles.sizes}>{SIZES.map((size) => <label key={size}>{size}<input type="number" min="0" value={variacoes[size]} onChange={(event) => handleVariation(size, event.target.value)} /></label>)}</div>
        </section>

        <button className={styles.submit} type="submit" disabled={saving}>{saving ? "Salvando..." : "Cadastrar produto"}</button>
      </form>
    </main>
  );
}
