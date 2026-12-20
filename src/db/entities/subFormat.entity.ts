import { Entity, Column, PrimaryGeneratedColumn, OneToMany } from 'typeorm';

@Entity('subformats')
export class SubFormat {
  @PrimaryGeneratedColumn()
  id: number;  // Identificador único del formato

  @Column({ name: 'sub_format_name' })
  subFormatName: string;  // Nombre del formato (regs)
  
  @Column({ type: 'varchar', nullable: true, name: 'abrev_sub_format' })
  abrevSubFormat: string | null;
}
