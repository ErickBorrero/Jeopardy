// Who's behind the mask: it comes off when the children have won.
export default function Face({ who, color, name }) {
  return (
    <figure className={`nt-face ${who}`} style={{ '--me': color }}>
      <img src={`/night/${who}-face.webp`} alt={name ? `${name} without a mask` : 'You, without your mask'} />
      <img className="off" src={`/night/${who}-off.webp`} alt="" />
      {name && <figcaption>{name}</figcaption>}
    </figure>
  );
}
