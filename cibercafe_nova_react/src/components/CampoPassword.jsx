import { useState } from 'react';

// Campo de contraseña con un botón (ojo) para mostrarla u ocultarla mientras se escribe,lo usan el login (Navbar) y el registro.
function CampoPassword({ id, etiqueta, placeholder, value, onChange, autoComplete, name }) {
    const [visible, setVisible] = useState(false);

    // Con visible = true el campo pasa a texto normal y el botón ofrece volver a ocultarla
    let tipo = 'password';
    let icono = 'fa-solid fa-eye';
    let textoBoton = 'Mostrar contraseña';
    if (visible) {
    tipo = 'text';
    icono = 'fa-solid fa-eye-slash';
    textoBoton = 'Ocultar contraseña';
}

return (
    <div className="input-wrapper">
    <i className="fa-solid fa-lock" aria-hidden="true"></i>
    <label htmlFor={id} className="visually-hidden">{etiqueta}</label>
    <input
        id={id}
        name={name}
        type={tipo}
        className="campo-con-boton"
        placeholder={placeholder}
        autoComplete={autoComplete}
        value={value}
        onChange={onChange}
        required
    />
      {/* type="button" para que no envíe el formulario; aria-pressed indica si está mostrando la contraseña */}
    <button
        type="button"
        className="boton-ver-password"
        aria-label={textoBoton}
        aria-pressed={visible}
        title={textoBoton}
        onClick={() => setVisible(!visible)}
    >
        <i className={icono} aria-hidden="true"></i>
    </button>
    </div>
);
}

export default CampoPassword;