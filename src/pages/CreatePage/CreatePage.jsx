import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { FiArrowLeft, FiImage, FiUploadCloud, FiX } from "react-icons/fi";
import { toast } from "react-toastify";
import { api } from "../../services/api.js";
import { getProduct } from "../../services/productService.js";
import { updateProduct, uploadProductImage } from "../../services/adminService.js";
import {
  getVisibleSubcategories,
  isBrasileiraoCategory,
  normalizeCatalogValue,
} from "../../utils/catalog.js";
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

function getRelationId(value) {
  return value && typeof value === "object" ? value.id : value;
}

function getProductTimeId(product) {
  return product.time_id ?? product.team_id ?? product.time?.id ?? "";
}

function getProductCategoryId(product, categories) {
  const directId =
    product.categoria_id ??
    product.category_id ??
    product.categoria?.id ??
    product.category?.id ??
    product.time?.categoria_id ??
    product.time?.category_id ??
    product.time?.categoria?.id ??
    product.time?.category?.id;
  if (directId != null) return String(getRelationId(directId));

  const slug =
    product.categoria_slug ??
    product.category_slug ??
    product.categoria?.slug ??
    product.category?.slug ??
    product.time?.categoria_slug ??
    product.time?.category_slug ??
    product.time?.categoria?.slug ??
    product.time?.category?.slug;
  const category = categories.find((item) =>
    [item.slug, item.nome, item.name]
      .filter(Boolean)
      .some((value) => normalizeCatalogValue(value) === normalizeCatalogValue(slug)),
  );
  return category?.id == null ? "" : String(category.id);
}

function getProductSubcategoryId(product, subcategories) {
  const directId =
    product.subcategoria_id ??
    product.subcategory_id ??
    product.subcategoria?.id ??
    product.subcategory?.id ??
    product.time?.subcategoria_id ??
    product.time?.subcategory_id ??
    product.time?.subcategoria?.id ??
    product.time?.subcategory?.id;
  if (directId != null) {
    const subcategory = subcategories.find(
      (item) => String(item.id) === String(getRelationId(directId)),
    );
    if (subcategory) return String(subcategory.id);
  }

  const slug =
    product.subcategoria_slug ??
    product.subcategory_slug ??
    product.subcategoria?.slug ??
    product.subcategory?.slug ??
    product.time?.subcategoria_slug ??
    product.time?.subcategory_slug ??
    product.time?.subcategoria?.slug ??
    product.time?.subcategory?.slug;
  const subcategory = subcategories.find((item) =>
    [item.slug, item.nome, item.name]
      .filter(Boolean)
      .some((value) => normalizeCatalogValue(value) === normalizeCatalogValue(slug)),
  );
  return subcategory?.id == null ? "" : String(subcategory.id);
}

export default function CreatePage() {
  const navigate = useNavigate();
  const { id: productId } = useParams();
  const isEditing = Boolean(productId);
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
  const [editingProduct, setEditingProduct] = useState(null);
  const [productLoading, setProductLoading] = useState(Boolean(productId));
  const [productLoadError, setProductLoadError] = useState("");
  const [classificationChanged, setClassificationChanged] = useState(false);
  const [selectedImages, setSelectedImages] = useState([]);
  const previewUrls = useRef(new Set());
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [subcategoriesLoading, setSubcategoriesLoading] = useState(false);
  const [subcategoriesReady, setSubcategoriesReady] = useState(false);
  const [teamsLoading, setTeamsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const classificationChangedRef = useRef(false);
  const selectedCategoryId =
    form.categoriaId ||
    (isEditing && editingProduct
      ? getProductCategoryId(editingProduct, categories)
      : "");
  const selectedCategory = categories.find(
    (item) => String(item.id) === String(selectedCategoryId),
  );
  const subcategoryRequired =
    isBrasileiraoCategory(selectedCategory) || subcategories.length > 0;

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
    if (!productId) return undefined;
    let active = true;
    getProduct(productId)
      .then((product) => {
        if (!active) return;
        classificationChangedRef.current = false;
        setClassificationChanged(false);
        setEditingProduct(product);
        setSubcategoriesLoading(true);
        setForm((current) => ({
          ...current,
          nome: product.nome || "",
          preco: product.preco ?? product.preco_original ?? "",
          descricao: product.descricao || "",
          ativo: product.ativo ?? true,
          timeId: String(getProductTimeId(product) || ""),
        }));
        const existingVariations = Array.isArray(product.variacoes)
          ? product.variacoes
          : [];
        setVariacoes({
          ...EMPTY_VARIATIONS,
          ...Object.fromEntries(
            existingVariations.map((variation) => [
              variation.tamanho,
              Number(variation.estoque) || 0,
            ]),
          ),
        });
      })
      .catch((error) => {
        if (!active) return;
        console.error("Erro ao carregar produto para edição:", error);
        const message = getErrorMessage(error, "Não foi possível carregar o produto.");
        setProductLoadError(message);
        toast.error(message);
      })
      .finally(() => {
        if (active) setProductLoading(false);
      });
    return () => { active = false; };
  }, [productId]);

  useEffect(() => {
    if (!selectedCategoryId) {
      return;
    }
    let active = true;
    const categoryId = selectedCategoryId;
    api.get("/admin/catalog/subcategories", { params: { categoria_id: categoryId } })
      .then(({ data }) => {
        if (active) {
          const responseOptions = Array.isArray(data) ? data : data.subcategories || [];
          const options = getVisibleSubcategories(selectedCategory, responseOptions);
          setSubcategories(options);
          setSubcategoriesReady(true);
          const preferredSubcategoryId =
            isEditing && !classificationChangedRef.current && editingProduct
              ? getProductSubcategoryId(editingProduct, options)
              : "";
          const selectedSubcategoryId =
            preferredSubcategoryId ||
            (options.length === 1 ? String(options[0].id) : "");
          if (selectedSubcategoryId) {
            setTeamsLoading(true);
            setForm((current) => ({ ...current, subcategoriaId: selectedSubcategoryId }));
          } else {
            setTeamsLoading(
              options.length === 0 && !isBrasileiraoCategory(selectedCategory),
            );
          }
        }
      })
      .catch((error) => {
        console.error("Erro ao carregar subcategorias:", error);
        toast.error(getErrorMessage(error, "Não foi possível carregar as subcategorias."));
        if (active) setTeamsLoading(false);
      })
      .finally(() => {
        if (active) setSubcategoriesLoading(false);
      });
    return () => { active = false; };
  }, [
    selectedCategoryId,
    selectedCategory,
    editingProduct,
    isEditing,
  ]);

  useEffect(() => {
    if (!selectedCategoryId || !subcategoriesReady || subcategoriesLoading) {
      return;
    }
    if (subcategoryRequired && !form.subcategoriaId) {
      return;
    }
    let active = true;
    const params = form.subcategoriaId
      ? { subcategoria_id: form.subcategoriaId }
      : {};
    api.get("/admin/catalog/teams", { params })
      .then(({ data }) => {
        if (active) {
          const options = Array.isArray(data) ? data : data.teams || [];
          setTeams(options);
          const currentProductTimeId =
            isEditing && !classificationChanged && editingProduct
              ? String(getProductTimeId(editingProduct) || "")
              : "";
          if (
            currentProductTimeId &&
            !options.some((item) => String(item.id) === currentProductTimeId)
          ) {
            setForm((current) =>
              current.timeId === currentProductTimeId
                ? { ...current, timeId: "" }
                : current,
            );
          }
        }
      })
      .catch((error) => {
        console.error("Erro ao carregar times:", error);
        toast.error(getErrorMessage(error, "Não foi possível carregar os times."));
      })
      .finally(() => { if (active) setTeamsLoading(false); });
    return () => { active = false; };
  }, [
    selectedCategoryId,
    form.subcategoriaId,
    subcategoriesReady,
    subcategoriesLoading,
    subcategoryRequired,
    classificationChanged,
    editingProduct,
    isEditing,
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
    classificationChangedRef.current = true;
    setClassificationChanged(true);
    setForm((current) => ({ ...current, categoriaId: value, subcategoriaId: "", timeId: "" }));
    setSubcategories([]);
    setSubcategoriesReady(false);
    setTeams([]);
    setSubcategoriesLoading(Boolean(value));
    setTeamsLoading(Boolean(value));
  };

  const handleSubcategoryChange = (event) => {
    const { value } = event.target;
    classificationChangedRef.current = true;
    setClassificationChanged(true);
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
      !selectedCategoryId ||
      !teams.some((item) => String(item.id) === String(form.timeId)) ||
      !subcategoriesReady ||
      (subcategoryRequired && !form.subcategoriaId) ||
      !form.timeId ||
      (!isEditing && !selectedImages.length)
    ) {
      toast.error(
        isEditing
          ? "Preencha os campos obrigatórios e selecione um time válido."
          : "Preencha os campos obrigatórios e envie ao menos uma imagem.",
      );
      return;
    }
    setSaving(true);
    try {
      const payload = {
        nome: form.nome.trim(),
        preco: Number(form.preco),
        descricao: form.descricao.trim(),
        ativo: form.ativo,
        time_id: Number(form.timeId),
      };
      const imagens = selectedImages.length
        ? await Promise.all(
          selectedImages.map(({ file: imageFile }) => uploadProductImage(imageFile)),
        )
        : [];
      if (imagens.length) {
        payload.imagem_url = imagens[0];
        payload.imagem_capa = imagens[0];
        payload.imagens_galeria = imagens;
      }

      if (isEditing) {
        await updateProduct(productId, payload);
        toast.success("Produto atualizado com sucesso.");
      } else {
        await api.post("/produtos/", {
          ...payload,
          imagem_url: imagens[0],
          imagem_capa: imagens[0],
          imagens_galeria: imagens,
          variacoes: SIZES.map((tamanho) => ({
            tamanho,
            estoque: variacoes[tamanho],
          })),
        });
        toast.success("Produto cadastrado com sucesso.");
      }
      navigate("/admin");
    } catch (error) {
      console.error(
        isEditing ? "Erro ao atualizar produto:" : "Erro ao cadastrar produto:",
        error,
      );
      toast.error(
        getErrorMessage(
          error,
          isEditing
            ? "Não foi possível atualizar o produto."
            : "Não foi possível cadastrar o produto.",
        ),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link to="/admin" className={styles.backLink}><FiArrowLeft /> Voltar ao painel</Link>
        <p className={styles.eyebrow}>PAINEL DO LOJISTA</p>
        <h1>{isEditing ? "Editar produto" : "Novo produto"}</h1>
        <p className={styles.subtitle}>Cadastre ou atualize os dados da camisa, classificação e estoque.</p>
      </header>
      {productLoadError && <p role="alert">{productLoadError}</p>}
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
            <label>Categoria *<select name="categoriaId" value={selectedCategoryId} onChange={handleCategoryChange} disabled={loadingOptions || productLoading || Boolean(productLoadError)} required><option value="">Selecione</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.nome || item.name}</option>)}</select></label>
            <label>
              Subcategoria{subcategoryRequired ? " *" : ""}
              <select
                name="subcategoriaId"
                value={form.subcategoriaId}
                onChange={handleSubcategoryChange}
                disabled={!selectedCategoryId || subcategoriesLoading || !subcategoriesReady || !subcategoryRequired || (isBrasileiraoCategory(selectedCategory) && !subcategories.length)}
                required={subcategoryRequired}
              >
                <option value="">
                  {subcategoriesLoading
                    ? "Carregando..."
                    : !selectedCategoryId
                      ? "Selecione uma categoria"
                      : !subcategoriesReady
                        ? "Falha ao carregar"
                        : subcategories.length
                          ? "Selecione"
                          : isBrasileiraoCategory(selectedCategory)
                            ? "Série A indisponível"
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
                disabled={!selectedCategoryId || !subcategoriesReady || subcategoriesLoading || (subcategoryRequired && !form.subcategoriaId) || teamsLoading}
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

        {!isEditing && <section className={styles.card}>
          <h2>Estoque por tamanho</h2>
          <div className={styles.sizes}>{SIZES.map((size) => <label key={size}>{size}<input type="number" min="0" value={variacoes[size]} onChange={(event) => handleVariation(size, event.target.value)} /></label>)}</div>
        </section>}

        <button className={styles.submit} type="submit" disabled={saving || productLoading || Boolean(productLoadError)}>{saving ? "Salvando..." : isEditing ? "Salvar alterações" : "Cadastrar produto"}</button>
      </form>
    </main>
  );
}
